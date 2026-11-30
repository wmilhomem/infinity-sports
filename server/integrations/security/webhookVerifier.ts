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
 * - Bloqueia replay via janela temporal (padrao 300s) e cache de nonces
 * - Valida formato/tamanho do nonce e limita crescimento do cache
 * - Opera em modo fail-closed caso o segredo nao esteja configurado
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

  resolveWebhookSecret(providerId: string, explicitSecret?: string): string {
    const explicit = (explicitSecret ?? '').trim();
    if (explicit) {
      return explicit;
    }
    const providerSecrets: Record<string, string | undefined> = {
      'api-football': process.env.WEBHOOK_SECRET_API_FOOTBALL,
      sportmonks: process.env.WEBHOOK_SECRET_SPORTMONKS,
      sportradar: process.env.WEBHOOK_SECRET_SPORTRADAR,
      'sandbox-fixture': process.env.WEBHOOK_SECRET_SANDBOX_FIXTURE,
    };
    const providerSecret = (providerSecrets[providerId] ?? '').trim();
    return providerSecret.length >= 16 ? providerSecret : '';
  }

  isSecretConfigured(explicitSecret?: string): boolean {
    const secret = (explicitSecret ?? process.env.SPORTS_WEBHOOK_SECRET ?? '').trim();
    return secret.length >= 16;
  }

  signPayload(rawPayload: Buffer, timestampSec: number, nonce: string, secret: string): string {
    const canonicalPrefix = Buffer.from(`${timestampSec}.${nonce}.`, 'utf8');
    const canonical = Buffer.concat([canonicalPrefix, rawPayload]);
    const digest = createHmac('sha256', secret).update(canonical).digest('hex');
    return `sha256=${digest}`;
  }

  verify(params: {
    providerId?: string;
    rawPayload: Buffer;
    signatureHeader?: string;
    timestampHeader?: string;
    nonceHeader?: string;
    explicitSecret?: string;
    nowMs?: number;
  }): WebhookVerificationResult {
    const secret = (params.explicitSecret ?? this.resolveWebhookSecret(params.providerId ?? '')).trim();
    if (secret.length < 16) {
      return {
        valid: false,
        statusCode: 503,
        errorCode: 'WEBHOOK_SECRET_NOT_CONFIGURED',
        reason:
          'SPORTS_WEBHOOK_SECRET nao configurado no servidor (minimo 16 caracteres). Endpoint operando em modo fail-closed.',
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
        reason: 'Cabecalhos obrigatorios ausentes (x-infinity-signature, x-infinity-timestamp, x-infinity-nonce).',
      };
    }

    if (nonce.length < 8 || nonce.length > 128) {
      return {
        valid: false,
        statusCode: 400,
        errorCode: 'INVALID_NONCE_FORMAT',
        reason: 'Nonce de webhook invalido (tamanho fora da faixa permitida).',
      };
    }

    const timestampSec = Number(tsRaw);
    if (!Number.isFinite(timestampSec)) {
      return {
        valid: false,
        statusCode: 401,
        errorCode: 'INVALID_TIMESTAMP',
        reason: 'Timestamp de webhook invalido.',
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

    if (this.seenNonces.size > 10000) {
      const excessKeys: string[] = [];
      for (const k of Array.from(this.seenNonces.keys())) {
        if (this.seenNonces.size <= 10000) {
          break;
        }
        excessKeys.push(k);
      }
      for (const k of excessKeys) {
        this.seenNonces.delete(k);
      }
    }

    if (this.seenNonces.has(nonce)) {
      return {
        valid: false,
        statusCode: 409,
        errorCode: 'REPLAY_NONCE_DETECTED',
        reason: `Nonce '${nonce}' ja processado (protecao anti-replay).`,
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
        reason: 'Assinatura HMAC-SHA256 invalida.',
      };
    }

    this.seenNonces.set(nonce, nowMs + this.replayWindowSeconds * 1000);
    return {
      valid: true,
      statusCode: 200,
      reason: 'Assinatura HMAC-SHA256 e protecao anti-replay verificadas.',
    };
  }
}
