import dotenv from 'dotenv';

dotenv.config();

export function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getEnv(name, fallback = '') {
  return process.env[name] ?? fallback;
}
