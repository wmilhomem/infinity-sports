import { Router } from 'express';
import type { DemoRequestPayload, SportSlug } from '../../src/types/sports.js';
import { SERVER_CONFIG } from '../config/env.js';
import { ContactService } from '../services/contactService.js';
import { StudioService } from '../services/studioService.js';
import { createSportsDataIntegrationHub } from '../integrations/hub.js';
import { createIntelligenceRouter } from './intelligence.js';
import { createIntegrationsRouter } from './integrations.js';
import { requireAdminAuth } from '../middleware/adminAuth.js';

export function createApiRouter(): Router {
  const router = Router();
  const studioService = new StudioService();
  const contactService = new ContactService();
  const integrationHub = createSportsDataIntegrationHub();

  const intelligenceRouter = createIntelligenceRouter(integrationHub.runtime);
  const integrationsRouter = createIntegrationsRouter(integrationHub);

  router.use(
    '/intelligence',
    (req, res, next) => {
      const path = req.path.replace(/\/+$/, '').toLowerCase();
      if (req.method === 'POST' || path === '/logs') {
        requireAdminAuth(req, res, next);
        return;
      }
      next();
    },
    intelligenceRouter,
  );

  router.use(
    '/integrations',
    (req, res, next) => {
      const path = req.path.replace(/\/+$/, '').toLowerCase();
      if (path.startsWith('/webhook/')) {
        next();
        return;
      }
      const isInternalRead = path === '/logs' || path.endsWith('/diagnostics');
      if (req.method === 'POST' || isInternalRead) {
        requireAdminAuth(req, res, next);
        return;
      }
      next();
    },
    integrationsRouter,
  );

  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      platform: SERVER_CONFIG.brandName,
      simulationMode: SERVER_CONFIG.simulationMode,
    });
  });

  router.get('/studio/overview', async (_req, res) => {
    try {
      const overview = await studioService.getOverview();
      res.json(overview);
    } catch {
      res.status(500).json({ error: 'Não foi possível carregar os dados demonstrativos do estúdio.' });
    }
  });

  router.get('/studio/matches', async (req, res) => {
    try {
      const sport = req.query.sport as SportSlug | undefined;
      const matches = await studioService.getMatches(sport);
      res.json({ isSimulation: true, matches });
    } catch {
      res.status(500).json({ error: 'Não foi possível listar as partidas demonstrativas.' });
    }
  });

  router.get('/studio/agents', async (_req, res) => {
    try {
      const agents = await studioService.getAgents();
      res.json({ isSimulation: true, agents });
    } catch {
      res.status(500).json({ error: 'Não foi possível consultar o catálogo de agentes.' });
    }
  });

  router.post('/demo-requests', async (req, res) => {
    const body = req.body as Partial<DemoRequestPayload>;
    const validation = contactService.validatePayload(body);

    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    try {
      const record = await contactService.submitRequest(body as DemoRequestPayload);
      res.status(201).json({
        success: true,
        message: 'Solicitação registrada com sucesso para análise empresarial.',
        requestId: record.id,
        createdAt: record.createdAt,
      });
    } catch {
      res.status(500).json({ error: 'Erro ao registrar solicitação de demonstração.' });
    }
  });

  return router;
}
