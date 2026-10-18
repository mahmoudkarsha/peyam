import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_ORG_SETTINGS } from '@messenger/shared';
import { OrgSettingsUpdater } from './recording-settings.service.js';

function setup(egressEnabled: boolean) {
  let state = { ...DEFAULT_ORG_SETTINGS, suspended: false };
  const orgSettings = {
    get: vi.fn(async () => state),
    update: vi.fn(async (_orgId: string, patch: Record<string, unknown>) => {
      const changedAt = patch.recordCallsChangedAt as Date | undefined;
      state = { ...state, ...patch, recordCallsChangedAt: changedAt ? changedAt.toISOString() : state.recordCallsChangedAt };
      return state;
    }),
  };
  const realtime = { toOrg: vi.fn() };
  const queue = { add: vi.fn(async () => undefined) };
  const updater = new OrgSettingsUpdater(orgSettings as never, { egressEnabled } as never, realtime as never, queue as never);
  return { updater, orgSettings, realtime, queue };
}

describe('OrgSettingsUpdater', () => {
  it('lets only the owner change recording settings', async () => {
    const { updater, orgSettings } = setup(true);
    await expect(updater.apply('o1', { recordCalls: true }, { kind: 'member', role: 'admin' })).rejects.toMatchObject({
      status: 403,
      response: { code: 'OWNER_ONLY' },
    });
    await expect(updater.apply('o1', { recordingRetentionDays: 30 }, { kind: 'member', role: 'admin' })).rejects.toMatchObject({ status: 403 });
    expect(orgSettings.update).not.toHaveBeenCalled();
    // Other settings stay open to whoever passed the route's permission check.
    await updater.apply('o1', { allowScreenShare: false }, { kind: 'member', role: 'admin' });
    expect(orgSettings.update).toHaveBeenCalledWith('o1', { allowScreenShare: false });
  });

  it('refuses to turn recording on without Egress', async () => {
    const { updater } = setup(false);
    await expect(updater.apply('o1', { recordCalls: true }, { kind: 'member', role: 'owner' })).rejects.toMatchObject({
      response: { code: 'RECORDING_UNAVAILABLE' },
    });
    await expect(updater.apply('o1', { recordCalls: true }, { kind: 'platform-admin' })).rejects.toMatchObject({
      response: { code: 'RECORDING_UNAVAILABLE' },
    });
  });

  it('stamps the change and alerts every member (owner or platform admin)', async () => {
    const { updater, realtime, queue } = setup(true);
    const s = await updater.apply('o1', { recordCalls: true }, { kind: 'member', role: 'owner' });
    expect(s.recordCalls).toBe(true);
    expect(s.recordCallsChangedAt).toBeTruthy();
    expect(realtime.toOrg).toHaveBeenCalledWith('o1', 'org:recording-notice', { recordCalls: true, changedAt: s.recordCallsChangedAt });
    expect(queue.add).toHaveBeenCalledWith('recording-notice', { orgId: 'o1', recordCalls: true, changedAt: s.recordCallsChangedAt }, expect.anything());

    // No change, no alert.
    await updater.apply('o1', { recordCalls: true }, { kind: 'platform-admin' });
    expect(queue.add).toHaveBeenCalledTimes(1);
    // Turning it off also alerts (the lighter notice).
    const off = await updater.apply('o1', { recordCalls: false }, { kind: 'platform-admin' });
    expect(off.recordCalls).toBe(false);
    expect(queue.add).toHaveBeenCalledTimes(2);
  });
});
