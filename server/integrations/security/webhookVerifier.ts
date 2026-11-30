import { createHmac, timingSafeEqual } from 'node:crypto';

export interface WebhookVerificationResult {
  valid: boolean;
  statusCode: number;
  errorCode?: string;
  reason: string;
}

/**
 * Verificador de autenticidade de webhooks esportivos:
 * - Valida assinatura HMAC-SHA256 com timingSafeEqual
 * - Bloqueia replay via janela temporal (padrão 300s) e cache de nonces
 * - Opera em modo fail-closed caso SPORTS_WEBHOOK_SECRET não esteja configurado
 */
export class WebhookVerifier {
  private readonly replayWindowSeconds: number;
  private readonly seenNonces = new Map<string, number>();

  constructor(replayWindowSeconds = 300) {
    this.replayWindowSeconds = replayWindowSeconds;
  }

  getReplayWindowSeconds(): number {
    return this.replayWindowSeconds;
  }

  isSecretConfigured(explicitSecret?: string): boolean {
    const secret = (explicitSecret ?? process.env.SPORTS_WEBHOOK_SECRET ?? '').trim();
    return secret.length >= 16;
  }

  signPayload(rawPayload: string, timestampSec: number, nonce: string, secret: string): string {
    const canonical = `${timestampSec}.${nonce}.${rawPayload}`;
    const digest = createHmac('sha256', secret).update(canonical).digest('hex');
    return `sha256=${digest}`;
  }

  verify(params: {
    rawPayload: string;
    signatureHeader?: string;
    timestampHeader?: string;
    nonceHeader?: string;
    explicitSecret?: string;
    nowMs?: number;
  }): WebhookVerificationResult {
    const secret = (params.explicitSecret ?? process.env.SPORTS_WEBHOOK_SECRET ?? '').trim();
    if (secret.length < 16) {
      return {
        valid: false,
        statusCode: 503,
        errorCode: 'WEBHOOK_SECRET_NOT_CONFIGURED',
        reason:
          'SPORTS_WEBHOOK_SECRET não configurado no servidor (mínimo 16 caracteres). Endpoint operando em modo fail-closed.',
      };
    }

    const sig = (params.signatureHeader ?? '').trim();
    const tsRaw = (params.timestampHeader ?? '').trim();
    const nonce = (params.nonceHeader ?? '').trim();

    if (!sig || !tsRaw || !nonce) {
      return {
        valid: false,
        statusCode: 401,
        errorCode: 'MISSING_WEBHOOK_HEADERS',
        reason: 'Cabeçalhos obrigatórios ausentes (x-infinity-signature, x-infinity-timestamp, x-infinity-nonce).',
      };
    }

    const timestampSec = Number(tsRaw);
    if (!Number.isFinite(timestampSec)) {
      return {
        valid: false,
        statusCode: 401,
        errorCode: 'INVALID_TIMESTAMP',
        reason: 'Timestamp de webhook inválido.',
      };
    }

    const nowMs = params.nowMs ?? Date.now();
    const skewSec = Math.abs(Math.floor(nowMs / 1000) - Math.floor(timestampSec));
    if (skewSec > this.replayWindowSeconds) {
      return {
        valid: false,
        statusCode: 401,
        errorCode: 'REPLAY_TIMESTAMP_EXPIRED',
        reason: `Timestamp fora da janela anti-replay (${skewSec}s > ${this.replayWindowSeconds}s).`,
      };
    }

    // Limpa nonces expirados
    for (const [key, expiresAt] of this.seenNonces.entries()) {
      if (expiresAt < nowMs) {
        this.seenNonces.delete(key);
      }
    }

    if (this.seenNonces.has(nonce)) {
      return {
        valid: false,
        statusCode: 409,
        errorCode: 'REPLAY_NONCE_DETECTED',
        reason: `Nonce '${nonce}' já processado (proteção anti-replay).`,
      };
    }

    const expected = this.signPayload(params.rawPayload, Math.floor(timestampSec), nonce, secret);
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);

    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      return {
        valid: false,
        statusCode: 401,
        errorCode: 'INVALID_SIGNATURE',
        reason: 'Assinatura HMAC-SHA256 inválida.',
      };
    }

    this.seenNonces.set(nonce, nowMs + this.replayWindowSeconds * 1000);
    return {
      valid: true,
      statusCode: 200,
      reason: 'Assinatura HMAC-SHA256 e proteção anti-replay verificadas.',
    };
  }
}
