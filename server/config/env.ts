import dotenv from 'dotenv';

dotenv.config();

export const SERVER_CONFIG = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  brandName: 'Infinity Sports',
  simulationMode: true,
} as const;
