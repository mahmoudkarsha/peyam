import { api } from './api';

/** Registers the service worker (PWA offline shell + Web Push). */
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { type: 'module', scope: '/' }).catch(() => undefined);
  });
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function notificationsSupported() {
  return 'Notification' in window;
}

/**
 * Asks for notification permission and, when the server has VAPID keys, subscribes this
 * browser to Web Push so messages arrive while the app is closed.
 */
export async function enableNotifications(): Promise<'granted' | 'denied' | 'default' | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission;
  try {
    const cfg = await api<{ webPush: { enabled: boolean; publicKey: string | null } }>('/push/config');
    if (!cfg.webPush.enabled || !cfg.webPush.publicKey || !('serviceWorker' in navigator)) return permission;
    const reg = await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(cfg.webPush.publicKey),
      }));
    const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    await api('/push/subscriptions', { method: 'POST', body: { endpoint: json.endpoint, keys: json.keys } });
  } catch {
    /* in-tab notifications still work */
  }
  return permission;
}

/** Drops this browser's push subscription (on sign-out). */
export async function disablePush() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await api('/push/subscriptions', { method: 'DELETE', body: { endpoint: sub.endpoint } }).catch(() => undefined);
      await sub.unsubscribe();
    }
  } catch {
    /* ignore */
  }
}
