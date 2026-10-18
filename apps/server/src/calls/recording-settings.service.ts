import { InjectQueue } from '@nestjs/bullmq';
import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type { UpdateOrgSettingsBody } from '@messenger/shared';
import { QUEUES } from '../infra/tokens.js';
import { type OrgState, type OrgStatePatch, OrgSettingsService } from '../orgs/org-settings.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { callError } from './call-errors.js';
import { ownerOnlyViolations } from './call-policy.js';
import { LiveKitService } from './livekit/livekit.service.js';

export interface RecordingNoticeJob {
  orgId: string;
  recordCalls: boolean;
  changedAt: string;
}

export type SettingsActor = { kind: 'member'; role: string } | { kind: 'platform-admin' };

/**
 * Applies an org settings change from the owner (/api/org/settings) or the platform admin
 * (/api/platform/orgs/:id). recordCalls and recordingRetentionDays are owner-only; turning
 * recording on needs Egress; a change alerts every member (in-app now, email + push by the worker).
 */
@Injectable()
export class OrgSettingsUpdater {
  constructor(
    private readonly orgSettings: OrgSettingsService,
    private readonly livekit: LiveKitService,
    private readonly realtime: RealtimeService,
    @InjectQueue(QUEUES.recordings) private readonly recordings: Queue<RecordingNoticeJob>,
  ) {}

  async apply(orgId: string, body: UpdateOrgSettingsBody & { suspended?: boolean }, actor: SettingsActor): Promise<OrgState> {
    if (actor.kind === 'member') {
      const denied = ownerOnlyViolations(body, actor.role);
      if (denied.length) {
        throw new ForbiddenException({ message: `Only the organization owner can change ${denied.join(', ')}`, code: 'OWNER_ONLY' });
      }
    }
    const current = await this.orgSettings.get(orgId);
    const changed = body.recordCalls !== undefined && body.recordCalls !== current.recordCalls;
    // Never let calls go silently unrecorded: no Egress, no recording setting.
    if (changed && body.recordCalls && !this.livekit.egressEnabled) throw callError('RECORDING_UNAVAILABLE');

    const patch: OrgStatePatch = { ...body };
    const now = new Date();
    if (changed) patch.recordCallsChangedAt = now;
    const state = Object.keys(patch).length ? await this.orgSettings.update(orgId, patch) : current;
    if (changed) {
      const notice = { recordCalls: state.recordCalls, changedAt: now.toISOString() };
      this.realtime.toOrg(orgId, 'org:recording-notice', notice);
      await this.recordings.add('recording-notice', { orgId, ...notice }, { attempts: 5, backoff: { type: 'exponential', delay: 10_000 }, removeOnComplete: 100 });
    }
    return state;
  }
}
