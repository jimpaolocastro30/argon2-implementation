import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 3000,
  jwtSecret: process.env.JWT_SECRET || 'change-me-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  argon2: {
    type: 2, // Argon2id
    memoryCost: 65536,
    timeCost: 3,
  },
};
