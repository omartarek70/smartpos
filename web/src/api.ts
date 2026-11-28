import { MOCK, mockCall } from './mock';
export const API = (import.meta as any).env?.VITE_API_URL ??
  (['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://127.0.0.1:5055' : '');
export type User = { id: number; email: string; fullName: string; role: 'Owner' | 'Manager' | 'Cashier'; branchId?: number | null };
export const session = () => { const t = localStorage.getItem('pos.token'), u = localStorage.getItem('pos.user'); return t && u ? { token: t, user: JSON.parse(u) as User } : null; };
export const saveSession = (t: string, u: User) => { localStorage.setItem('pos.token', t); localStorage.setItem('pos.user', JSON.stringify(u)); };
export const logout = () => { localStorage.removeItem('pos.token'); localStorage.removeItem('pos.user'); location.href = '/login'; };
export class NetworkError extends Error {}
export async function api<T = any>(path: string, body?: unknown, method?: string): Promise<T> {
  const s = session(); let res: Response;
  if (MOCK) {
    if (!navigator.onLine) throw new NetworkError('Cannot reach the server.');
    const m = await mockCall(method ?? (body !== undefined ? 'POST' : 'GET'), path, body as any, s?.token ?? null);
    if (!m.ok) { if (m.status === 401 && s) logout(); throw new Error(m.message); }
    return m.data as T;
  }
  try {
    res = await fetch(`${API}/api/${path}`, { method: method ?? (body !== undefined ? 'POST' : 'GET'), headers: { 'content-type': 'application/json', ...(s ? { Authorization: `Bearer ${s.token}` } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch { throw new NetworkError('Cannot reach the server.'); }
  if (res.status === 401 && s) logout();
  const text = await res.text(); const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.message ?? (res.status === 403 ? 'Not allowed for your role.' : `Request failed (${res.status})`));
  return data as T;
}
// Offline queue: sales made without a connection are kept in localStorage and sent later.
// The server de-duplicates by clientId, so a retry can never double-charge or double-deduct stock.
const QK = 'pos.queue';
export const queued = (): any[] => JSON.parse(localStorage.getItem(QK) ?? '[]');
export const enqueue = (sale: any) => localStorage.setItem(QK, JSON.stringify([...queued(), sale]));
export async function syncQueue(): Promise<{ sent: number; failed: number }> {
  let sent = 0, failed = 0; const left: any[] = [];
  for (const s of queued()) { try { await api('sales', s); sent++; } catch (e) { if (e instanceof NetworkError) left.push(s); else failed++; } }
  localStorage.setItem(QK, JSON.stringify(left)); return { sent, failed };
}
export const egp = (n: number) => `${Math.round(n).toLocaleString()} EGP`;
