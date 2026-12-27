// api/index.js
export default async function handler(req, res) {
  console.log(`[SSR] Request: ${req.method} ${req.url}`);

  try {
    const { reqHandler } = await import('../dist/zoo-connect-web/server/server.mjs');
    return reqHandler(req, res);
  } catch (error) {
    console.error('SSR Error:', error);

    try {
      const fs = await import('fs');
      const path = await import('path');

      const browserDir = path.join(process.cwd(), 'dist/zoo-connect-web/browser');
      const candidates = ['index.csr.html', 'index.html'];
      const fallbackPath = candidates
        .map((file) => path.join(browserDir, file))
        .find((candidate) => fs.existsSync(candidate));

      if (!fallbackPath) {
        throw new Error('No fallback HTML found');
      }

      const indexHtml = fs.readFileSync(fallbackPath, 'utf-8');
      console.log(`[SSR] Serving fallback HTML from ${path.basename(fallbackPath)}`);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(indexHtml);
    } catch (fallbackError) {
      console.error('Fallback Error:', fallbackError);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(500).send(
        '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Error del Servidor</title></head><body><h1>Error del Servidor</h1><p>La aplicación no se pudo cargar correctamente.</p></body></html>',
      );
    }
  }
}
