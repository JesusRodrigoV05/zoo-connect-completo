import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express, { NextFunction, Request, Response } from 'express';
import { join } from 'node:path';
import { GoogleGenAI } from '@google/genai';

import 'dotenv/config';
import { QuizJsonSchema, QuizSchema } from '@models/quiz/quiz.schemas';
import { environment } from '@env';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();

/**
 * Rewrite deep-path hashed assets to root.
 * Angular build bug: <script src="main-XXXXX.js"> is placed before <base href="/">,
 * so on deep routes the browser resolves relative script paths incorrectly.
 * E.g., F5 on /osi/matriz-riesgos requests /osi/main-XXXXX.js instead of /main-XXXXX.js
 */
app.use((req, res, next) => {
  if (req.method !== 'GET') return next();
  const m = req.path.match(/\/([\w-]+-[A-Z0-9]{8}\.(?:js|css))$/);
  if (m) req.url = '/' + m[1];
  next();
});
const allowedHosts = (process.env['NG_ALLOWED_HOSTS'] || 'localhost,127.0.0.1')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);
const angularApp = new AngularNodeAppEngine({ allowedHosts });
const backendInternalUrl =
  process.env['BACKEND_INTERNAL_URL'] || 'http://127.0.0.1:8000/zooconnect';

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    res.status(401).json({ error: 'Acceso denegado: No autenticado' });
    return;
  }

  try {
    const backendRealUrl = backendInternalUrl + '/auth/me';
    const validationResponse = await fetch(backendRealUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!validationResponse.ok) {
      throw new Error('Token inválido o expirado');
    }

    next();
  } catch (error) {
    res.status(403).json({ error: 'Token inválido' });
    return;
  }
};

app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/zooconnect', async (req: Request, res: Response) => {
  const targetUrl = new URL(
    req.originalUrl,
    backendInternalUrl.replace(/\/zooconnect\/?$/, ''),
  );
  const headers = new Headers();

  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) {
      continue;
    }

    if (['host', 'connection', 'content-length'].includes(key.toLowerCase())) {
      continue;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        headers.append(key, item);
      }
    } else {
      headers.set(key, value);
    }
  }

  try {
    const backendResponse = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : req,
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });

    res.status(backendResponse.status);
    backendResponse.headers.forEach((value, key) => {
      if (
        !['content-encoding', 'transfer-encoding', 'connection'].includes(
          key.toLowerCase(),
        )
      ) {
        res.setHeader(key, value);
      }
    });

    if (!backendResponse.body) {
      res.end();
      return;
    }

    const buffer = Buffer.from(await backendResponse.arrayBuffer());
    res.send(buffer);
  } catch (error) {
    console.error('Backend proxy error:', error);
    res.status(502).json({ error: 'Backend no disponible' });
  }
});

const CITY_PATTERN = /^[\p{L}\p{N}\s,.-]{1,64}$/u;
const ALLOWED_DIFFICULTIES = new Set([
  'facil',
  'fácil',
  'medio',
  'dificil',
  'difícil',
]);
const MAX_RATE_LIMIT_KEYS = 2000;

function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    if (buckets.size >= MAX_RATE_LIMIT_KEYS) {
      for (const [k, entry] of buckets.entries()) {
        if (entry.resetAt <= now) {
          buckets.delete(k);
        }
      }
      if (buckets.size >= MAX_RATE_LIMIT_KEYS) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== undefined) {
          buckets.delete(oldestKey);
        }
      }
    }

    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const current = buckets.get(key);
    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (current.count >= maxRequests) {
      res.status(429).json({ error: 'Demasiadas solicitudes. Intenta nuevamente más tarde.' });
      return;
    }

    current.count += 1;
    next();
  };
}

const weatherRateLimit = createRateLimiter(30, 60_000);
const quizRateLimit = createRateLimiter(10, 60_000);

function sanitizeTopic(raw: unknown): string {
  if (typeof raw !== 'string') {
    return 'Fauna Silvestre y Conservación';
  }
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  return cleaned || 'Fauna Silvestre y Conservación';
}

app.get('/api/weather', requireAuth, weatherRateLimit, async (req, res) => {
  const rawCity = typeof req.query['city'] === 'string' ? req.query['city'].trim() : '';
  const city = rawCity || 'La Paz';

  if (!CITY_PATTERN.test(city)) {
    return res.status(400).json({ error: 'Ciudad inválida' });
  }

  const apiKey = process.env['WEATHER_API_KEY'];
  if (!apiKey) {
    return res
      .status(500)
      .json({ error: 'Servicio de clima no configurado' });
  }

  const apiUrl = new URL('https://api.weatherapi.com/v1/current.json');
  apiUrl.searchParams.set('key', apiKey);
  apiUrl.searchParams.set('q', city);

  try {
    const apiResponse = await fetch(apiUrl);

    if (!apiResponse.ok) {
      return res
        .status(apiResponse.status)
        .json({ error: 'Error fetching weather data' });
    }

    const data = await apiResponse.json();

    return res.json(data);
  } catch (error) {
    console.error('Error fetching weather data:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.get('/api/generate-quiz', requireAuth, quizRateLimit, async (req, res) => {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    return res.status(500).json({ error: 'Servicio de quiz no configurado' });
  }

  const parsedAmount = Number.parseInt(String(req.query['amount'] ?? '5'), 10);
  const amount = Number.isFinite(parsedAmount)
    ? Math.min(15, Math.max(1, parsedAmount))
    : 5;

  const rawDifficulty =
    typeof req.query['difficulty'] === 'string'
      ? req.query['difficulty'].trim().toLowerCase()
      : 'medio';
  const difficulty = ALLOWED_DIFFICULTIES.has(rawDifficulty) ? rawDifficulty : 'medio';

  const topic = sanitizeTopic(req.query['category']);

  try {
    // AJUSTE EXACTO SEGÚN LA DOCUMENTACIÓN OFICIAL DEL SDK UNIFICADO
    const ai = new GoogleGenAI({ vertexai: false, apiKey });

    const prompt = `
          Genera un quiz educativo sobre: "${topic}".
          Cantidad: ${amount}. Dificultad: ${difficulty}. Idioma: Español Neutro.
        `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: 'Eres un experto zoólogo y educador veterinario.',
        responseMimeType: 'application/json',
        responseJsonSchema: QuizJsonSchema,
      },
    });

    const rawData = JSON.parse(response.text!);
    const quizData = QuizSchema.parse(rawData);

    return res.json(quizData);
  } catch (error) {
    console.error('Error generando quiz con Gemini:', error);
    return res.status(500).json({
      error: 'Error al generar el quiz',
    });
  }
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url)) {
  const port = process.env['PORT'] || 4200;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Angular running on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or serverless platforms like Vercel.
 */
export const reqHandler = createNodeRequestHandler(app);

/**
 * Express app instance for serverless platforms
 */
export { app };

/**
 * Default export for compatibility with serverless platforms
 */
export default app;
