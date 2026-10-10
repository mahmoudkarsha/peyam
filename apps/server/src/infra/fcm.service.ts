import { Inject, Injectable, Logger } from '@nestjs/common';
import { type App, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging, type Message } from 'firebase-admin/messaging';
import { ENV, type Env } from '../config/env.js';

export interface FcmPayload {
  /** Shown by the OS when the app is in the background (omit for data-only pushes). */
  notification?: { title: string; body: string };
  data: Record<string, string>;
  /** Android collapse key / iOS thread id */
  tag?: string;
  /** Seconds the push stays relevant (calls: short). */
  ttlSeconds?: number;
  highPriority?: boolean;
}

const INVALID_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

/**
 * Firebase Cloud Messaging for the mobile apps. Disabled unless FCM_SERVICE_ACCOUNT is set,
 * so the stack runs without a Firebase project.
 */
@Injectable()
export class FcmService {
  private readonly logger = new Logger(FcmService.name);
  private app: App | null = null;

  constructor(@Inject(ENV) env: Env) {
    if (!env.FCM_SERVICE_ACCOUNT) return;
    try {
      const raw = env.FCM_SERVICE_ACCOUNT.trim().startsWith('{')
        ? env.FCM_SERVICE_ACCOUNT
        : Buffer.from(env.FCM_SERVICE_ACCOUNT, 'base64').toString('utf8');
      const account = JSON.parse(raw) as { project_id: string; client_email: string; private_key: string };
      this.app =
        getApps().find((a) => a.name === 'messenger') ??
        initializeApp(
          {
            credential: cert({
              projectId: account.project_id,
              clientEmail: account.client_email,
              privateKey: account.private_key,
            }),
          },
          'messenger',
        );
      this.logger.log(`FCM enabled for project ${account.project_id}`);
    } catch (err) {
      this.logger.error(`FCM_SERVICE_ACCOUNT is invalid: ${(err as Error).message}`);
    }
  }

  get enabled(): boolean {
    return this.app !== null;
  }

  /** Sends to many tokens; returns tokens that are no longer valid (to delete). */
  async send(tokens: string[], p: FcmPayload): Promise<string[]> {
    if (!this.app || tokens.length === 0) return [];
    const ttl = (p.ttlSeconds ?? 3600) * 1000;
    const invalid: string[] = [];
    for (let i = 0; i < tokens.length; i += 500) {
      const chunk = tokens.slice(i, i + 500);
      const res = await getMessaging(this.app).sendEach(
        chunk.map(
          (token): Message => ({
            token,
            notification: p.notification,
            data: p.data,
            android: {
              priority: p.highPriority ? 'high' : 'normal',
              ttl,
              collapseKey: p.tag,
              notification: p.notification ? { channelId: 'messages', tag: p.tag } : undefined,
            },
            apns: {
              headers: {
                'apns-priority': p.highPriority || p.notification ? '10' : '5',
                'apns-expiration': String(Math.floor((Date.now() + ttl) / 1000)),
              },
              payload: {
                aps: p.notification
                  ? { threadId: p.tag, sound: 'default' }
                  : { contentAvailable: true },
              },
            },
          }),
        ),
      );
      res.responses.forEach((r, idx) => {
        if (!r.success && r.error && INVALID_TOKEN_CODES.has(r.error.code)) invalid.push(chunk[idx]!);
        else if (!r.success) this.logger.warn(`FCM send failed: ${r.error?.code} ${r.error?.message}`);
      });
    }
    return invalid;
  }
}
