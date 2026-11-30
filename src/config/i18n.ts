import type { LocaleCode } from '../types/sports';
import { BRAND } from './brand';

export interface LocaleDictionary {
  locale: LocaleCode;
  label: string;
  nav: {
    platform: string;
    intelligence: string;
    modalities: string;
    technology: string;
    enterprise: string;
    enterStudio: string;
    requestDemo: string;
  };
  simulationBanner: string;
  demoMatchDisclaimer: string;
}

export const I18N_DICTIONARIES: Record<LocaleCode, LocaleDictionary> = {
  'pt-BR': {
    locale: 'pt-BR',
    label: 'Português (Brasil)',
    nav: {
      platform: 'Plataforma',
      intelligence: 'Inteligência',
      modalities: 'Modalidades',
      technology: 'Tecnologia',
      enterprise: 'Para empresas',
      enterStudio: 'Entrar',
      requestDemo: 'Solicitar demonstração',
    },
    simulationBanner:
      `Ambiente de demonstração ${BRAND.name} — Os dados exibidos são simulados para validação de arquitetura e interface.`,
    demoMatchDisclaimer: 'DEMONSTRAÇÃO SIMULADA — NÃO REPRESENTA UMA PARTIDA AO VIVO.',
  },
  en: {
    locale: 'en',
    label: 'English (Estrutura preparada)',
    nav: {
      platform: 'Platform',
      intelligence: 'Intelligence',
      modalities: 'Sports',
      technology: 'Technology',
      enterprise: 'Enterprise',
      enterStudio: 'Enter Studio',
      requestDemo: 'Request Demo',
    },
    simulationBanner:
      `${BRAND.name} demonstration environment — Displayed data is simulated for architecture preview.`,
    demoMatchDisclaimer: 'SIMULATED DEMONSTRATION — DOES NOT REPRESENT A LIVE MATCH.',
  },
  es: {
    locale: 'es',
    label: 'Español (Estructura preparada)',
    nav: {
      platform: 'Plataforma',
      intelligence: 'Inteligencia',
      modalities: 'Modalidades',
      technology: 'Tecnología',
      enterprise: 'Empresas',
      enterStudio: 'Entrar',
      requestDemo: 'Solicitar demostración',
    },
    simulationBanner:
      `Entorno de demostración ${BRAND.name} — Los datos mostrados son simulados para validación de arquitectura.`,
    demoMatchDisclaimer: 'DEMOSTRACIÓN SIMULADA — NO REPRESENTA UN PARTIDO EN VIVO.',
  },
};

export const DEFAULT_LOCALE: LocaleCode = 'pt-BR';
