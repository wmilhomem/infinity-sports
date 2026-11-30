export interface BrandConfig {
  id: string;
  name: string;
  shortName: string;
  category: string;
  valueProposition: string;
  positioning: string;
  marketFocus: string;
  copyrightOwner: string;
  copyrightYear: number;
}

export const BRAND: BrandConfig = {
  id: 'infinity-sports',
  name: 'Infinity Sports',
  shortName: 'Infinity Sports',
  category: 'Plataforma de Inteligência Esportiva e Broadcasting com IA',
  valueProposition:
    'Transformamos dados esportivos em experiências inteligentes, com narração, análise e transmissão produzidas por Inteligência Artificial.',
  positioning: 'Uma nova geração de broadcasting esportivo.',
  marketFocus: 'Brasil · Arquitetura preparada para expansão internacional',
  copyrightOwner: 'Infinity Sports',
  copyrightYear: 2026,
};
