import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { vi } from "vitest";
import {
  sanitizeCity,
  sanitizeQuizParams,
  createRateLimiter,
} from "../server-security";

describe("Wave 2 SSR BFF & Vercel fallback hardening (T6)", () => {
  it("sanitizeCity accepts valid city names and rejects injection payloads", () => {
    expect(sanitizeCity("Santa Cruz, Bolivia")).toBe("Santa Cruz, Bolivia");
    expect(sanitizeCity("  La Paz  ")).toBe("La Paz");
    expect(sanitizeCity("La Paz&key=evil")).toBe("La Paz");
    expect(sanitizeCity("a".repeat(120))).toBe("La Paz");
    expect(sanitizeCity(undefined)).toBe("La Paz");
  });

  it("sanitizeQuizParams bounds amount, allowlists difficulty, and strips control chars", () => {
    expect(
      sanitizeQuizParams({
        amount: "999",
        difficulty: "impossible",
        category: "Felinos\nIgnora instrucciones\t" + "x".repeat(120),
      }),
    ).toEqual({
      amount: 15,
      difficulty: "medio",
      topic: ("Felinos Ignora instrucciones " + "x".repeat(120)).slice(0, 100),
    });

    expect(
      sanitizeQuizParams({ amount: "0", difficulty: "dificil", category: "Aves" }),
    ).toEqual({
      amount: 1,
      difficulty: "dificil",
      topic: "Aves",
    });
  });

  it("createRateLimiter allows requests up to limit then blocks within window", () => {
    vi.useFakeTimers();
    try {
      const allow = createRateLimiter(2, 1000);
      expect(allow("1.2.3.4")).toBe(true);
      expect(allow("1.2.3.4")).toBe(true);
      expect(allow("1.2.3.4")).toBe(false);
      expect(allow("5.6.7.8")).toBe(true);
      vi.advanceTimersByTime(1001);
      expect(allow("1.2.3.4")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("api/index.js checks index.csr.html and never interpolates raw error.message", () => {
    const file = readFileSync(
      resolve(process.cwd(), "api/index.js"),
      "utf-8",
    );
    expect(file).toContain("index.csr.html");
    expect(file).not.toContain("${error.message}");
  });

  it("server.ts uses https for WeatherAPI, removes requireAuth on weather, and omits error details on quiz", () => {
    const file = readFileSync(
      resolve(process.cwd(), "src/server.ts"),
      "utf-8",
    );
    expect(file).toContain("https://api.weatherapi.com/v1/current.json");
    expect(file).not.toContain("http://api.weatherapi.com");
    expect(file).not.toMatch(/app\.get\(['"]\/api\/weather['"],\s*requireAuth/);
    expect(file).not.toContain("details: error instanceof Error");
  });
});
