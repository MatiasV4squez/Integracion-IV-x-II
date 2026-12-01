/** Raíz del API Gateway (EXPO_PUBLIC_API_URL, en .env). null = modo demo sin backend. */
export const API_BASE = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || null;
