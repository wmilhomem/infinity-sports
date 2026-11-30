import { after, test } from 'node:test';
import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';
import express from 'express';
import type { Request, Response } from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebhookVerifier } from '../server/integrations/security/webhookVerifier.js';
import { requireAdminAuth } from '../server/middleware/adminAuth.js';
import { createRateLimiter } from '../server/middleware/rateLimit.js';
import { createSportsDataIntegrationHub } from '../server/integrations/hub.js';
import { createApiRouter } from '../server/routes/api.js';

const WEBHOOK_SECRET = 'infinity-sports-security-sprint-2026';

function webhookBody(matchExternalId: string) {
  return {
    matchExternalId,
    events: [
      {
        providerEventId: 'sec-ev-001',
        rawType: 'PASS_SEQUENCE',
        teamExternalId: 'team-sec',
        athleteExternalId: 'sec-01',
        period: 1,
        minute: 12,
        second: 5,
        x: 60,
        y: 40,
      },
    ],
  };
}

const ENV_KEYS = [
  'SPORTS_WEBHOOK_SECRET',
  'WEBHOOK_SECRET_API_FOOTBALL',
  'WEBHOOK_SECRET_SPORTMONKS',
  'WEBHOOK_SECRET_SPORTRADAR',
  'WEBHOOK_SECRET_SANDBOX_FIXTURE',
] as const;

function clearWebhookEnv(): Record<string, string | undefined> {
  const previous: Record<string, string | undefined> = {};
  for (const key of ENV_KEYS) {
    previous[key] = process.env[key];
    delete process.env[key];
  }
  return previous;
}

function restoreEnv(previous: Record<string, string | undefined>): void {
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

test('Webhook: assinatura valida, payload integro e ingestao confirmada (202)', async () => {
  const hub = createSportsDataIntegrationHub();
  const bodyObj = webhookBody(hub.runtime.matchId);
  const rawPayload = Buffer.from(JSON.stringify(bodyObj), 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const nonce = 'nonce-valid-0001';
  const verifier = new WebhookVerifier(300);
  const signature = verifier.signPayload(rawPayload, nowSec, nonce, WEBHOOK_SECRET);

  const res = await hub.ingestionService.processWebhook({
    providerId: 'sandbox-fixture',
    rawPayload,
    parsedBody: bodyObj,
    signatureHeader: signature,
    timestampHeader: String(nowSec),
    nonceHeader: nonce,
    explicitSecret: WEBHOOK_SECRET,
  });

  assert.equal(res.verified, true);
  assert.equal(res.statusCode, 202);
});

test('Webhook: payload adulterado e rejeitado (401 INVALID_SIGNATURE)', async () => {
  const hub = createSportsDataIntegrationHub();
  const bodyObj = webhookBody(hub.runtime.matchId);
  const rawPayload = Buffer.from(JSON.stringify(bodyObj), 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const nonce = 'nonce-tamper-001';
  const verifier = new WebhookVerifier(300);
  const signature = verifier.signPayload(rawPayload, nowSec, nonce, WEBHOOK_SECRET);
  const tampered = signature.slice(0, -4) + (signature.slice(-4) === '0000' ? '1111' : '0000');

  const res = await hub.ingestionService.processWebhook({
    providerId: 'sandbox-fixture',
    rawPayload,
    parsedBody: bodyObj,
    signatureHeader: tampered,
    timestampHeader: String(nowSec),
    nonceHeader: nonce,
    explicitSecret: WEBHOOK_SECRET,
  });

  assert.equal(res.verified, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.errorCode, 'INVALID_SIGNATURE');
});

test('Webhook: sem segredo configurado opera fail-closed (503)', async () => {
  const hub = createSportsDataIntegrationHub();
  const bodyObj = webhookBody(hub.runtime.matchId);
  const rawPayload = Buffer.from(JSON.stringify(bodyObj), 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const verifier = new WebhookVerifier(300);
  const signature = verifier.signPayload(rawPayload, nowSec, 'nonce-nosecret-1', WEBHOOK_SECRET);
  const previous = clearWebhookEnv();

  try {
    const res = await hub.ingestionService.processWebhook({
      providerId: 'sandbox-fixture',
      rawPayload,
      parsedBody: bodyObj,
      signatureHeader: signature,
      timestampHeader: String(nowSec),
      nonceHeader: 'nonce-nosecret-1',
    });
    assert.equal(res.verified, false);
    assert.equal(res.statusCode, 503);
    assert.equal(res.errorCode, 'WEBHOOK_SECRET_NOT_CONFIGURED');
  } finally {
    restoreEnv(previous);
  }
});

test('Webhook: segredo errado e rejeitado (401 INVALID_SIGNATURE)', async () => {
  const hub = createSportsDataIntegrationHub();
  const bodyObj = webhookBody(hub.runtime.matchId);
  const rawPayload = Buffer.from(JSON.stringify(bodyObj), 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const nonce = 'nonce-wrongsec1';
  const verifier = new WebhookVerifier(300);
  const signature = verifier.signPayload(rawPayload, nowSec, nonce, 'wrong-secret-value-9999');

  const res = await hub.ingestionService.processWebhook({
    providerId: 'sandbox-fixture',
    rawPayload,
    parsedBody: bodyObj,
    signatureHeader: signature,
    timestampHeader: String(nowSec),
    nonceHeader: nonce,
    explicitSecret: WEBHOOK_SECRET,
  });

  assert.equal(res.verified, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.errorCode, 'INVALID_SIGNATURE');
});

test('Webhook: timestamp fora da janela anti-replay e rejeitado (401)', () => {
  const verifier = new WebhookVerifier(300);
  const rawPayload = Buffer.from('{"a":1}', 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const expiredSec = nowSec - 400;
  const signature = verifier.signPayload(rawPayload, expiredSec, 'nonce-expired-1', WEBHOOK_SECRET);

  const res = verifier.verify({
    providerId: 'sandbox-fixture',
    rawPayload,
    signatureHeader: signature,
    timestampHeader: String(expiredSec),
    nonceHeader: 'nonce-expired-1',
    explicitSecret: WEBHOOK_SECRET,
    nowMs: Date.now(),
  });

  assert.equal(res.valid, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.errorCode, 'REPLAY_TIMESTAMP_EXPIRED');
});

test('Webhook: nonce repetido e bloqueado (409 REPLAY_NONCE_DETECTED)', async () => {
  const hub = createSportsDataIntegrationHub();
  const bodyObj = webhookBody(hub.runtime.matchId);
  const rawPayload = Buffer.from(JSON.stringify(bodyObj), 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const nonce = 'nonce-repeat-001';
  const verifier = new WebhookVerifier(300);
  const signature = verifier.signPayload(rawPayload, nowSec, nonce, WEBHOOK_SECRET);

  const params = {
    providerId: 'sandbox-fixture' as const,
    rawPayload,
    parsedBody: bodyObj,
    signatureHeader: signature,
    timestampHeader: String(nowSec),
    nonceHeader: nonce,
    explicitSecret: WEBHOOK_SECRET,
  };

  const first = await hub.ingestionService.processWebhook(params);
  assert.equal(first.verified, true);

  const replay = await hub.ingestionService.processWebhook(params);
  assert.equal(replay.verified, false);
  assert.equal(replay.statusCode, 409);
  assert.equal(replay.errorCode, 'REPLAY_NONCE_DETECTED');
});

test('Webhook: nonce com formato invalido e rejeitado (400 INVALID_NONCE_FORMAT)', async () => {
  const hub = createSportsDataIntegrationHub();
  const bodyObj = webhookBody(hub.runtime.matchId);
  const rawPayload = Buffer.from(JSON.stringify(bodyObj), 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const verifier = new WebhookVerifier(300);

  for (const nonce of ['abc', 'n'.repeat(200)]) {
    const signature = verifier.signPayload(rawPayload, nowSec, nonce, WEBHOOK_SECRET);
    const res = await hub.ingestionService.processWebhook({
      providerId: 'sandbox-fixture',
      rawPayload,
      parsedBody: bodyObj,
      signatureHeader: signature,
      timestampHeader: String(nowSec),
      nonceHeader: nonce,
      explicitSecret: WEBHOOK_SECRET,
    });
    assert.equal(res.verified, false, 'nonce invalido deveria ser rejeitado');
    assert.equal(res.statusCode, 400);
    assert.equal(res.errorCode, 'INVALID_NONCE_FORMAT');
  }
});

test('Webhook: mesmo nonce em requisicoes concorrentes aceita no maximo uma', async () => {
  const hub = createSportsDataIntegrationHub();
  const bodyObj = webhookBody(hub.runtime.matchId);
  const rawPayload = Buffer.from(JSON.stringify(bodyObj), 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const nonce = 'nonce-concurrent1';
  const verifier = new WebhookVerifier(300);
  const signature = verifier.signPayload(rawPayload, nowSec, nonce, WEBHOOK_SECRET);

  const params = {
    providerId: 'sandbox-fixture' as const,
    rawPayload,
    parsedBody: bodyObj,
    signatureHeader: signature,
    timestampHeader: String(nowSec),
    nonceHeader: nonce,
    explicitSecret: WEBHOOK_SECRET,
  };

  const results = await Promise.all([
    hub.ingestionService.processWebhook(params),
    hub.ingestionService.processWebhook(params),
  ]);

  const accepted = results.filter((r) => r.verified);
  const rejected = results.filter((r) => !r.verified);
  assert.equal(accepted.length, 1, 'exatamente uma requisicao concorrente deveria ser aceita');
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].statusCode, 409);
});

test('Webhook: diferenca de formatacao JSON invalida a assinatura (raw body obrigatorio)', () => {
  const verifier = new WebhookVerifier(300);
  const compact = Buffer.from('{"matchExternalId":"m1","events":[]}', 'utf8');
  const spaced = Buffer.from('{ "matchExternalId": "m1", "events": [] }', 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const nonce = 'nonce-jsonfmt-01';

  const signature = verifier.signPayload(compact, nowSec, nonce, WEBHOOK_SECRET);
  const res = verifier.verify({
    providerId: 'sandbox-fixture',
    rawPayload: spaced,
    signatureHeader: signature,
    timestampHeader: String(nowSec),
    nonceHeader: nonce,
    explicitSecret: WEBHOOK_SECRET,
  });

  assert.equal(res.valid, false, 'assinatura sobre payload re-serializado deveria falhar');
  assert.equal(res.statusCode, 401);
  assert.equal(res.errorCode, 'INVALID_SIGNATURE');
});

test('Webhook: segredos independentes por provedor (sem segredo global implicito)', () => {
  const verifier = new WebhookVerifier(300);
  const previous = clearWebhookEnv();
  const providerSecret = 'api-football-secret-2026';
  const globalSecret = 'global-shared-secret-2026';
  const rawPayload = Buffer.from('{"a":1}', 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const nonce = 'nonce-provider-01';

  try {
    process.env.WEBHOOK_SECRET_API_FOOTBALL = providerSecret;
    process.env.SPORTS_WEBHOOK_SECRET = globalSecret;

    const signature = verifier.signPayload(rawPayload, nowSec, nonce, providerSecret);
    const football = verifier.verify({
      providerId: 'api-football',
      rawPayload,
      signatureHeader: signature,
      timestampHeader: String(nowSec),
      nonceHeader: nonce,
      nowMs: Date.now(),
    });
    assert.equal(football.valid, true, 'provedor com proprio segredo deveria validar');

    const sportmonksSig = verifier.signPayload(rawPayload, nowSec, nonce, globalSecret);
    const sportmonks = verifier.verify({
      providerId: 'sportmonks',
      rawPayload,
      signatureHeader: sportmonksSig,
      timestampHeader: String(nowSec),
      nonceHeader: nonce,
      nowMs: Date.now(),
    });
    assert.equal(sportmonks.valid, false, 'segredo global nao deve ser usado implicitamente');
    assert.equal(sportmonks.statusCode, 503);
    assert.equal(sportmonks.errorCode, 'WEBHOOK_SECRET_NOT_CONFIGURED');
  } finally {
    restoreEnv(previous);
  }
});

test('Webhook: express.json captura o Buffer original byte-a-byte e o HMAC usa esses bytes', async () => {
  const app = express();
  app.use(
    express.json({
      limit: '1mb',
      verify: (req: Request, _res: Response, buf: Buffer) => {
        req.rawBody = buf;
      },
    }),
  );
  app.post('/echo', (req, res) => {
    const raw = req.rawBody;
    res.json({
      isBuffer: Buffer.isBuffer(raw),
      hex: raw ? raw.toString('hex') : null,
      text: raw ? raw.toString('utf8') : null,
    });
  });

  const server: Server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const address = server.address() as AddressInfo;

  try {
    const original = '{ "matchExternalId": "m-raw", "events": [], "athleteName": "Cabeça de gol — João" }';
    const response = await fetch('http://127.0.0.1:' + address.port + '/echo', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: original,
    });
    const payload = (await response.json()) as { isBuffer?: boolean; hex?: string; text?: string };
    assert.equal(payload.isBuffer, true, 'rawBody deve ser um Buffer, nao string');
    assert.equal(payload.text, original, 'raw body deve preservar a formatacao e os acentos UTF-8 originais');
    assert.equal(
      payload.hex,
      Buffer.from(original, 'utf8').toString('hex'),
      'hex do rawBody deve coincidir byte-a-byte com os bytes enviados',
    );

    const captured = Buffer.from(payload.hex ?? '', 'hex');
    const verifier = new WebhookVerifier(300);
    const nowSec = Math.floor(Date.now() / 1000);
    const nonce = 'nonce-echobuf-01';
    const signature = verifier.signPayload(captured, nowSec, nonce, WEBHOOK_SECRET);

    const manual =
      'sha256=' +
      createHmac('sha256', WEBHOOK_SECRET)
        .update(Buffer.concat([Buffer.from(`${nowSec}.${nonce}.`, 'utf8'), captured]))
        .digest('hex');
    assert.equal(signature, manual, 'HMAC deve ser calculado sobre o Buffer capturado pelo express');

    const res = verifier.verify({
      providerId: 'sandbox-fixture',
      rawPayload: captured,
      signatureHeader: signature,
      timestampHeader: String(nowSec),
      nonceHeader: nonce,
      explicitSecret: WEBHOOK_SECRET,
    });
    assert.equal(res.valid, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Webhook: HMAC-SHA256 e calculado sobre o Buffer original sem conversao intermediaria', () => {
  const verifier = new WebhookVerifier(300);
  const body = '{ "matchExternalId": "m-bytes", "events": [], "athleteName": "Cabeça de gol — João & Não" }';
  const rawBuffer = Buffer.from(body, 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const nonce = 'nonce-bytes-0001';

  const signature = verifier.signPayload(rawBuffer, nowSec, nonce, WEBHOOK_SECRET);

  const expected =
    'sha256=' +
    createHmac('sha256', WEBHOOK_SECRET)
      .update(Buffer.concat([Buffer.from(`${nowSec}.${nonce}.`, 'utf8'), rawBuffer]))
      .digest('hex');
  assert.equal(signature, expected, 'HMAC deve ser identico ao calculo manual sobre os bytes originais');

  const res = verifier.verify({
    providerId: 'sandbox-fixture',
    rawPayload: rawBuffer,
    signatureHeader: signature,
    timestampHeader: String(nowSec),
    nonceHeader: nonce,
    explicitSecret: WEBHOOK_SECRET,
  });
  assert.equal(res.valid, true);
});

test('Webhook: um unico byte alterado no corpo invalida a assinatura', () => {
  const verifier = new WebhookVerifier(300);
  const body = '{"matchExternalId":"m-byte","events":[],"athleteName":"Cabeça"}';
  const original = Buffer.from(body, 'utf8');
  const nowSec = Math.floor(Date.now() / 1000);
  const nonce = 'nonce-byteflip-01';
  const signature = verifier.signPayload(original, nowSec, nonce, WEBHOOK_SECRET);

  const altered = Buffer.from(original);
  const target = altered.indexOf(0x43);
  assert.ok(target >= 0, 'corpo de teste deve conter o byte esperado');
  altered[target] ^= 0x01;

  const res = verifier.verify({
    providerId: 'sandbox-fixture',
    rawPayload: altered,
    signatureHeader: signature,
    timestampHeader: String(nowSec),
    nonceHeader: nonce,
    explicitSecret: WEBHOOK_SECRET,
  });
  assert.equal(res.valid, false, 'um unico byte alterado deve invalidar a assinatura');
  assert.equal(res.statusCode, 401);
  assert.equal(res.errorCode, 'INVALID_SIGNATURE');
});

test('Webhook: corpos UTF-8 acentuados e representacoes JSON distintas validam apenas sobre seus proprios bytes', () => {
  const verifier = new WebhookVerifier(300);
  const nowSec = Math.floor(Date.now() / 1000);

  const literal = '{"matchExternalId":"m1","events":[],"athleteName":"Cabeça de gol — João & Não"}';
  const escaped =
    '{"matchExternalId":"m1","events":[],"athleteName":"Cabe\\u00e7a de gol \\u2014 Jo\\u00e3o & N\\u00e3o"}';
  const pretty =
    '{\n  "matchExternalId": "m1",\n  "events": [],\n  "athleteName": "Cabeça de gol — João & Não"\n}';
  const variants = [literal, escaped, pretty];

  variants.forEach((variant, index) => {
    const buffer = Buffer.from(variant, 'utf8');
    const nonce = 'nonce-variant-00' + index;
    const signature = verifier.signPayload(buffer, nowSec, nonce, WEBHOOK_SECRET);
    const res = verifier.verify({
      providerId: 'sandbox-fixture',
      rawPayload: buffer,
      signatureHeader: signature,
      timestampHeader: String(nowSec),
      nonceHeader: nonce,
      explicitSecret: WEBHOOK_SECRET,
    });
    assert.equal(res.valid, true, 'variante ' + index + ' deve validar sobre seus proprios bytes');
  });

  const crossNonce = 'nonce-variant-cross';
  const sigLiteral = verifier.signPayload(Buffer.from(literal, 'utf8'), nowSec, crossNonce, WEBHOOK_SECRET);
  const cross = verifier.verify({
    providerId: 'sandbox-fixture',
    rawPayload: Buffer.from(pretty, 'utf8'),
    signatureHeader: sigLiteral,
    timestampHeader: String(nowSec),
    nonceHeader: crossNonce,
    explicitSecret: WEBHOOK_SECRET,
  });
  assert.equal(cross.valid, false, 'bytes de outra representacao nao devem validar');
  assert.equal(cross.errorCode, 'INVALID_SIGNATURE');

  const latinNonce = 'nonce-variant-ltn1';
  const sigLatin1 = verifier.signPayload(Buffer.from(literal, 'latin1'), nowSec, latinNonce, WEBHOOK_SECRET);
  const wrongEncoding = verifier.verify({
    providerId: 'sandbox-fixture',
    rawPayload: Buffer.from(literal, 'utf8'),
    signatureHeader: sigLatin1,
    timestampHeader: String(nowSec),
    nonceHeader: latinNonce,
    explicitSecret: WEBHOOK_SECRET,
  });
  assert.equal(wrongEncoding.valid, false, 'assinatura sobre bytes de encoding incorreto nao deve validar');
  assert.equal(wrongEncoding.errorCode, 'INVALID_SIGNATURE');
});

let webhookServer: Server | undefined;
let webhookBaseUrl: string | undefined;

async function startWebhookApp(): Promise<string> {
  if (webhookBaseUrl) {
    return webhookBaseUrl;
  }
  const app = express();
  app.use(
    express.json({
      limit: '1mb',
      verify: (req: Request, _res: Response, buf: Buffer) => {
        req.rawBody = buf;
      },
    }),
  );
  app.use('/api', createApiRouter());
  const server: Server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  webhookServer = server;
  webhookBaseUrl = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
  return webhookBaseUrl;
}

test('Webhook rota real: ausencia de rawBody e rejeitada (400 RAW_BODY_MISSING)', async () => {
  const base = await startWebhookApp();
  const previous = process.env.WEBHOOK_SECRET_SANDBOX_FIXTURE;

  try {
    process.env.WEBHOOK_SECRET_SANDBOX_FIXTURE = WEBHOOK_SECRET;

    const noRaw = await fetch(base + '/api/integrations/webhook/sandbox-fixture', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: '{"matchExternalId":"hist-fut-2026-001","events":[]}',
    });
    assert.equal(noRaw.status, 400, 'sem rawBody a rota deve rejeitar');
    const noRawBody = (await noRaw.json()) as { errorCode?: string };
    assert.equal(noRawBody.errorCode, 'RAW_BODY_MISSING');

    const noSig = await fetch(base + '/api/integrations/webhook/sandbox-fixture', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"matchExternalId":"hist-fut-2026-001","events":[]}',
    });
    assert.equal(
      noSig.status,
      401,
      'com rawBody presente o fluxo avanca para a verificacao de assinatura',
    );
    const noSigBody = (await noSig.json()) as { errorCode?: string };
    assert.equal(noSigBody.errorCode, 'MISSING_WEBHOOK_HEADERS');
  } finally {
    restoreEnv({ WEBHOOK_SECRET_SANDBOX_FIXTURE: previous });
  }
});

test('Webhook rota real: HMAC validado sobre os bytes exatos enviados por HTTP (UTF-8 acentuado)', async () => {
  const base = await startWebhookApp();
  const previous = process.env.WEBHOOK_SECRET_SANDBOX_FIXTURE;

  try {
    process.env.WEBHOOK_SECRET_SANDBOX_FIXTURE = WEBHOOK_SECRET;

    const body = JSON.stringify({
      matchExternalId: 'hist-fut-2026-001',
      events: [
        {
          providerEventId: 'wh-bytes-01',
          rawType: 'PASS_SEQUENCE',
          teamExternalId: 'team-bytes',
          athleteExternalId: 'ath-bytes-01',
          athleteName: 'Gol de cabeça — João & Não',
          period: 1,
          minute: 10,
          second: 3,
          x: 55,
          y: 41,
        },
      ],
    });
    const wireBytes = Buffer.from(body, 'utf8');
    const nowSec = Math.floor(Date.now() / 1000);
    const nonce = 'nonce-httpraw-001';
    const signature =
      'sha256=' +
      createHmac('sha256', WEBHOOK_SECRET)
        .update(Buffer.concat([Buffer.from(`${nowSec}.${nonce}.`, 'utf8'), wireBytes]))
        .digest('hex');

    const accepted = await fetch(base + '/api/integrations/webhook/sandbox-fixture', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-infinity-signature': signature,
        'x-infinity-timestamp': String(nowSec),
        'x-infinity-nonce': nonce,
      },
      body,
    });
    assert.equal(accepted.status, 202, 'assinatura sobre os bytes enviados deve ser aceita');
    const acceptedBody = (await accepted.json()) as { verified?: boolean };
    assert.equal(acceptedBody.verified, true);

    const tamperedNonce = 'nonce-httpraw-002';
    const tamperedSignature =
      'sha256=' +
      createHmac('sha256', WEBHOOK_SECRET)
        .update(Buffer.concat([Buffer.from(`${nowSec}.${tamperedNonce}.`, 'utf8'), wireBytes]))
        .digest('hex');
    const tamperedBody = body.replace('cabeça', 'cabeca');
    assert.notEqual(tamperedBody, body, 'corpo adulterado deve diferir em bytes');

    const rejected = await fetch(base + '/api/integrations/webhook/sandbox-fixture', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-infinity-signature': tamperedSignature,
        'x-infinity-timestamp': String(nowSec),
        'x-infinity-nonce': tamperedNonce,
      },
      body: tamperedBody,
    });
    assert.equal(rejected.status, 401, 'um byte alterado deve invalidar a assinatura');
    const rejectedBody = (await rejected.json()) as { errorCode?: string };
    assert.equal(rejectedBody.errorCode, 'INVALID_SIGNATURE');
  } finally {
    restoreEnv({ WEBHOOK_SECRET_SANDBOX_FIXTURE: previous });
  }
});

let adminServer: Server | undefined;

after(async () => {
  if (adminServer) {
    await new Promise((resolve) => adminServer?.close(resolve));
  }
  if (webhookServer) {
    await new Promise((resolve) => webhookServer?.close(resolve));
  }
});

let adminBaseUrl: string | undefined;

async function startAdminApp(): Promise<string> {
  if (adminBaseUrl) {
    return adminBaseUrl;
  }
  const app = express();
  app.use(express.json());
  app.get('/public', (_req, res) => {
    res.json({ ok: true });
  });
  app.post('/admin', requireAdminAuth, (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/limited', createRateLimiter({ windowMs: 60_000, max: 3 }), (_req, res) => {
    res.json({ ok: true });
  });

  const server: Server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  adminServer = server;
  const address = server.address() as AddressInfo;
  adminBaseUrl = 'http://127.0.0.1:' + address.port;
  return adminBaseUrl;
}

test('Admin: acesso anonimo a rota protegida negado (401) e acesso com token valido aceito', async () => {
  const base = await startAdminApp();
  const previousToken = process.env.ADMIN_API_TOKEN;
  const previousEnv = process.env.NODE_ENV;

  try {
    process.env.ADMIN_API_TOKEN = 'admin-token-security-sprint';
    delete process.env.NODE_ENV;

    const anonymous = await fetch(base + '/admin', { method: 'POST' });
    assert.equal(anonymous.status, 401);
    const anonymousBody = (await anonymous.json()) as { errorCode?: string };
    assert.equal(anonymousBody.errorCode, 'UNAUTHORIZED');

    const invalid = await fetch(base + '/admin', {
      method: 'POST',
      headers: { authorization: 'Bearer wrong-token-value-123' },
    });
    assert.equal(invalid.status, 401);

    const validBearer = await fetch(base + '/admin', {
      method: 'POST',
      headers: { authorization: 'Bearer admin-token-security-sprint' },
    });
    assert.equal(validBearer.status, 200);

    const validHeader = await fetch(base + '/admin', {
      method: 'POST',
      headers: { 'x-admin-token': 'admin-token-security-sprint' },
    });
    assert.equal(validHeader.status, 200);
  } finally {
    restoreEnv({ ADMIN_API_TOKEN: previousToken, NODE_ENV: previousEnv });
  }
});

test('Admin: rotas publicas continuam acessiveis sem autenticacao', async () => {
  const base = await startAdminApp();
  const previousToken = process.env.ADMIN_API_TOKEN;

  try {
    process.env.ADMIN_API_TOKEN = 'admin-token-security-sprint';

    const publicRes = await fetch(base + '/public');
    assert.equal(publicRes.status, 200);
    const publicBody = (await publicRes.json()) as { ok?: boolean };
    assert.equal(publicBody.ok, true);
  } finally {
    restoreEnv({ ADMIN_API_TOKEN: previousToken });
  }
});

test('Admin: producao sem ADMIN_API_TOKEN e fail-closed (503)', async () => {
  const base = await startAdminApp();
  const previousToken = process.env.ADMIN_API_TOKEN;
  const previousEnv = process.env.NODE_ENV;

  try {
    delete process.env.ADMIN_API_TOKEN;
    process.env.NODE_ENV = 'production';

    const res = await fetch(base + '/admin', { method: 'POST' });
    assert.equal(res.status, 503);
    const body = (await res.json()) as { errorCode?: string };
    assert.equal(body.errorCode, 'ADMIN_AUTH_NOT_CONFIGURED');
  } finally {
    restoreEnv({ ADMIN_API_TOKEN: previousToken, NODE_ENV: previousEnv });
  }
});

test('Rate limit: excede o limite da janela e responde 429', async () => {
  const base = await startAdminApp();

  for (let i = 0; i < 3; i += 1) {
    const res = await fetch(base + '/limited');
    assert.equal(res.status, 200, 'dentro do limite deveria ser 200');
  }

  const limited = await fetch(base + '/limited');
  assert.equal(limited.status, 429);
  const body = (await limited.json()) as { errorCode?: string };
  assert.equal(body.errorCode, 'RATE_LIMIT_EXCEEDED');
});

test('Admin: trailing slash e case nao contornam o guard de rotas administrativas', async () => {
  const app = express();
  app.use('/api', createApiRouter());
  const server: Server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const address = server.address() as AddressInfo;
  const base = 'http://127.0.0.1:' + address.port;
  const previousToken = process.env.ADMIN_API_TOKEN;
  const previousEnv = process.env.NODE_ENV;

  try {
    process.env.ADMIN_API_TOKEN = 'audit-guard-token-2026';
    delete process.env.NODE_ENV;

    const protectedProbes: Array<{ path: string; method: 'GET' | 'POST' }> = [
      { path: '/api/intelligence/logs', method: 'GET' },
      { path: '/api/intelligence/logs/', method: 'GET' },
      { path: '/api/intelligence/LOGS', method: 'GET' },
      { path: '/api/integrations/logs/', method: 'GET' },
      { path: '/api/integrations/matches/hist-fut-2026-001/diagnostics', method: 'GET' },
      { path: '/api/integrations/matches/hist-fut-2026-001/diagnostics/', method: 'GET' },
      { path: '/api/intelligence/step', method: 'POST' },
      { path: '/api/intelligence/step/', method: 'POST' },
    ];
    for (const probe of protectedProbes) {
      const res = await fetch(base + probe.path, { method: probe.method });
      assert.equal(res.status, 401, probe.path + ' deveria exigir token de administracao');
    }

    const authedLogs = await fetch(base + '/api/intelligence/logs/', {
      headers: { authorization: 'Bearer audit-guard-token-2026' },
    });
    assert.equal(authedLogs.status, 200, 'com token valido o acesso deveria ser liberado');

    const health = await fetch(base + '/api/health');
    assert.equal(health.status, 200, 'rota publica nao pode ser afetada pelo guard');

    const publicOverview = await fetch(base + '/api/integrations/overview');
    assert.equal(publicOverview.status, 200, 'overview publico nao pode ser afetado pelo guard');
  } finally {
    restoreEnv({ ADMIN_API_TOKEN: previousToken, NODE_ENV: previousEnv });
    await new Promise((resolve) => server.close(resolve));
  }
});
