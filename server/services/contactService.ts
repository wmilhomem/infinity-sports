import type { DemoRequestPayload, DemoRequestRecord } from '../../src/types/sports.js';
import type { DemoRequestRepository } from '../domain/contracts.js';

class InMemoryDemoRequestRepository implements DemoRequestRepository {
  private readonly records: DemoRequestRecord[] = [];

  async save(payload: DemoRequestPayload): Promise<DemoRequestRecord> {
    const record: DemoRequestRecord = {
      ...payload,
      id: `req-${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
    };
    this.records.push(record);
    return record;
  }

  async listAll(): Promise<DemoRequestRecord[]> {
    return [...this.records];
  }
}

export class ContactService {
  private readonly repository: DemoRequestRepository = new InMemoryDemoRequestRepository();

  validatePayload(raw: Partial<DemoRequestPayload>): { valid: boolean; error?: string } {
    if (!raw.name || raw.name.trim().length < 2) {
      return { valid: false, error: 'Informe um nome válido (mínimo de 2 caracteres).' };
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!raw.email || !emailRegex.test(raw.email.trim())) {
      return { valid: false, error: 'Informe um e-mail corporativo válido.' };
    }
    if (!raw.organization || raw.organization.trim().length < 2) {
      return { valid: false, error: 'Informe o nome da organização ou instituição.' };
    }
    if (!raw.segment) {
      return { valid: false, error: 'Selecione o segmento de atuação.' };
    }
    if (!raw.message || raw.message.trim().length < 10) {
      return { valid: false, error: 'Descreva brevemente sua necessidade (mínimo de 10 caracteres).' };
    }
    return { valid: true };
  }

  async submitRequest(payload: DemoRequestPayload): Promise<DemoRequestRecord> {
    return this.repository.save({
      name: payload.name.trim(),
      email: payload.email.trim(),
      organization: payload.organization.trim(),
      segment: payload.segment,
      message: payload.message.trim(),
    });
  }
}
