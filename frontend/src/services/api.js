import axios from 'axios';

const root = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export const api = axios.create({
  baseURL: root,
  timeout: 60_000,
  headers: { 'Content-Type': 'application/json' },
});

export function getErrorMessage(err, def = 'Une erreur est survenue.') {
  const d = err.response?.data;
  if (d && typeof d.error === 'string') return d.error;
  if (typeof d === 'string') return d;
  if (err.message) return err.message;
  return def;
}
