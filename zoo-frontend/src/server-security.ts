const CITY_PATTERN = /^[\p{L}\d\s,.-]{1,80}$/u;
const ALLOWED_DIFFICULTIES = new Set(["facil", "medio", "dificil"]);
const DEFAULT_CITY = "La Paz";
const DEFAULT_TOPIC = "Fauna Silvestre y Conservación";

export function sanitizeCity(raw: unknown): string {
  if (typeof raw !== "string") return DEFAULT_CITY;
  const trimmed = raw.trim();
  if (!CITY_PATTERN.test(trimmed)) return DEFAULT_CITY;
  return trimmed;
}

export interface SanitizedQuizParams {
  amount: number;
  difficulty: string;
  topic: string;
}

export function sanitizeQuizParams(
  query: Record<string, unknown>,
): SanitizedQuizParams {
  const parsedAmount = Number.parseInt(String(query["amount"] ?? "5"), 10);
  const amount = Number.isFinite(parsedAmount)
    ? Math.min(15, Math.max(1, parsedAmount))
    : 5;

  const rawDiff =
    typeof query["difficulty"] === "string"
      ? query["difficulty"].trim().toLowerCase()
      : "medio";
  const difficulty = ALLOWED_DIFFICULTIES.has(rawDiff) ? rawDiff : "medio";

  const rawCategory =
    typeof query["category"] === "string" ? query["category"] : DEFAULT_TOPIC;
  const cleanedTopic = rawCategory
    .replace(/[\x00-\x1f\x7f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);

  return {
    amount,
    difficulty,
    topic: cleanedTopic || DEFAULT_TOPIC,
  };
}

export function createRateLimiter(
  maxRequests: number,
  windowMs: number,
): (key: string) => boolean {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (key: string): boolean => {
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || now >= existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (existing.count >= maxRequests) {
      return false;
    }
    existing.count += 1;
    return true;
  };
}
