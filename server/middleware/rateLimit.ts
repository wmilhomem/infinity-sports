import type { NextFunction, Request, Response } from 'express';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
}

export function createRateLimiter(options: RateLimitOptions) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = req.ip ?? 'unknown';
    const timestamps = (hits.get(key) ?? []).filter((t) => now - t < options.windowMs);

    if (timestamps.length >= options.max) {
      timestamps.push(now);
      hits.set(key, timestamps);
      res.status(429).json({
        error: 'Limite de requisicoes excedido.',
        errorCode: 'RATE_LIMIT_EXCEEDED',
      });
      return;
    }

    timestamps.push(now);
    hits.set(key, timestamps);

    if (hits.size > 10000) {
      for (const k of Array.from(hits.keys())) {
        const list = hits.get(k) ?? [];
        if (list.length === 0 || now - list[list.length - 1] > options.windowMs) {
          hits.delete(k);
        }
        if (hits.size <= 10000) {
          break;
        }
      }
    }

    next();
  };
}
