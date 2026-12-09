export const LOGIN_WELCOME_DURATION_MS = 4000;

const STORAGE_KEY = 'nexora.login.welcome_alert';
const MAX_STALE_MS = 15000;

export interface LoginWelcomePayload {
  email: string;
  userName?: string;
  createdAt: number;
}

export function queueLoginWelcomeAlert(params: {
  email: string;
  userName?: string;
}): void {
  if (typeof window === 'undefined') return;
  const payload: LoginWelcomePayload = {
    email: params.email.trim(),
    userName: params.userName?.trim() || undefined,
    createdAt: Date.now(),
  };
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignorar si sessionStorage está restringido
  }
  window.dispatchEvent(new Event('nexora:login-welcome'));
}

export function consumeLoginWelcomeAlert(): LoginWelcomePayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(STORAGE_KEY);
    const parsed = JSON.parse(raw) as LoginWelcomePayload;
    if (!parsed?.email) return null;
    if (Date.now() - (parsed.createdAt || 0) > MAX_STALE_MS) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
