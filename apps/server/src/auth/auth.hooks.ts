import { Injectable, Logger } from '@nestjs/common';
import {
  AfterCreate,
  AfterDelete,
  AfterUpdate,
  AuthService,
  BeforeCreate,
  DatabaseHook,
} from '@thallesp/nestjs-better-auth';
import { rooms } from '@messenger/shared';
import { OrgSettingsService } from '../orgs/org-settings.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type { Auth } from './auth.factory.js';
import { AuthDbService } from './auth-db.service.js';

interface SessionRow {
  id: string;
  token: string;
  userId: string;
  activeOrganizationId?: string | null;
}

/**
 * Session lifecycle rules:
 * - a new session starts with the user's first org active (multi-org users switch later)
 * - single-device policy: if the active org has `singleDevice`, creating a session or
 *   switching into that org revokes the user's other sessions
 * - deleted/revoked sessions are disconnected from realtime on every replica
 */
@Injectable()
@DatabaseHook()
export class AuthHooks {
  private readonly logger = new Logger(AuthHooks.name);

  constructor(
    private readonly authDb: AuthDbService,
    private readonly orgSettings: OrgSettingsService,
    private readonly realtime: RealtimeService,
    private readonly auth: AuthService<Auth>,
  ) {}

  @BeforeCreate('session')
  async defaultActiveOrg(session: SessionRow) {
    if (session.activeOrganizationId) return;
    const memberships = await this.authDb.listUserMemberships(String(session.userId));
    const first = memberships.sort((a, b) => +a.createdAt - +b.createdAt)[0];
    if (!first) return;
    return { data: { ...session, activeOrganizationId: first.organizationId } };
  }

  @AfterCreate('session')
  async enforceOnCreate(session: SessionRow) {
    await this.enforceSingleDevice(session);
  }

  @AfterUpdate('session')
  async enforceOnSwitch(session: SessionRow) {
    if (session.activeOrganizationId) await this.enforceSingleDevice(session);
  }

  @AfterDelete('session')
  async onSessionDeleted(session: SessionRow) {
    const sid = String(session.id);
    this.realtime.toRooms(rooms.session(sid), 'session:force-logout', { reason: 'revoked' });
    this.realtime.disconnect(rooms.session(sid));
  }

  private async enforceSingleDevice(session: SessionRow): Promise<void> {
    const orgId = session.activeOrganizationId ? String(session.activeOrganizationId) : null;
    if (!orgId) return;
    const settings = await this.orgSettings.get(orgId);
    if (!settings.singleDevice) return;
    await this.revokeOtherSessions(String(session.userId), String(session.id), 'single-device');
  }

  async revokeOtherSessions(
    userId: string,
    keepSessionId: string | null,
    reason: 'single-device' | 'revoked' | 'admin',
  ): Promise<number> {
    const ctx = await this.auth.instance.$context;
    const sessions = await this.authDb.listSessionIds(userId);
    let revoked = 0;
    for (const s of sessions) {
      if (s.id === keepSessionId) continue;
      this.realtime.toRooms(rooms.session(s.id), 'session:force-logout', { reason });
      this.realtime.disconnect(rooms.session(s.id));
      await ctx.internalAdapter.deleteSession(s.token);
      revoked++;
    }
    if (revoked) this.logger.log(`Revoked ${revoked} session(s) for user ${userId} (${reason})`);
    return revoked;
  }
}
