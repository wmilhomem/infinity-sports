import { timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

function extractToken(req: Request): string {
  const authorization = req.header('authorization') ?? '';
  if (authorization.toLowerCase().startsWith('bearer ')) {
    return authorization.slice(7).trim();
  }
  const headerToken = req.header('x-admin-token');
  if (headerToken && headerToken.trim().length > 0) {
    return headerToken.trim();
  }
  return '';
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const configured = (process.env.ADMIN_API_TOKEN ?? '').trim();

  if (configured.length === 0) {
    if (process.env.NODE_ENV === 'production') {
      res.status(503).json({
        error: 'ADMIN_API_TOKEN nao configurado no servidor. Rotas de administracao bloqueadas (fail-closed).',
        errorCode: 'ADMIN_AUTH_NOT_CONFIGURED',
      });
      return;
    }
    next();
    return;
  }

  const provided = extractToken(req);
  if (provided.length === 0) {
    res.status(401).json({
      error: 'Token de administracao ausente.',
      errorCode: 'UNAUTHORIZED',
    });
    return;
  }

  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(configured, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    res.status(401).json({
      error: 'Token de administracao invalido.',
      errorCode: 'UNAUTHORIZED',
    });
    return;
  }

  next();
}
