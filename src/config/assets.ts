import type { SportSlug } from '../types/sports';

export const GENERATED_ASSETS = {
  heroBroadcastHub: '/src/assets/images/hero_broadcast_hub_1796001828941.jpg',
  sports: {
    futebol: '/src/assets/images/sport_futebol_1796001828588.jpg',
    basquete: '/src/assets/images/sport_basquete_1796001829121.jpg',
    tenis: '/src/assets/images/sport_tenis_1796001830228.jpg',
    automobilismo: '/src/assets/images/sport_automobilismo_1796001830371.jpg',
    volei: '/src/assets/images/sport_volei_1796001830615.jpg',
  } as Partial<Record<SportSlug, string>>,
};
