import {
  FeatureNotInPlanError,
  NoRecorderError,
  UploadLimitTooHighError,
} from "./organization-settings.errors.js";

/** What the owners of an organization decide for everybody in it. */
export interface SettingsValues {
  /** A new login ends the other logins of the same person. */
  readonly singleDevice: boolean;
  readonly maxUploadSizeBytes: number;
  readonly callsEnabled: boolean;
  readonly videoEnabled: boolean;
  readonly groupCallsEnabled: boolean;
  readonly screenSharingEnabled: boolean;
  readonly maxCallParticipants: number;
  readonly recordingEnabled: boolean;
  /** `null`: recordings are kept for ever. */
  readonly recordingRetentionDays: number | null;
  /** Nobody works in the organization without a second step at the login. */
  readonly secondStepRequired: boolean;
}

/** The same, with the time at which recording was switched on or off last. */
export interface SettingsState extends SettingsValues {
  readonly recordingChangedAt?: Date | undefined;
}

/** What is sent to change them. What is missing stays. */
export type SettingsChanges = {
  readonly [Name in keyof SettingsValues]?: SettingsValues[Name] | undefined;
};

/** What the server can do, whatever an organization wants. */
export interface ServerAbilities {
  /** It has a media server. */
  readonly groupCallsAvailable: boolean;
  /** It has a recorder. */
  readonly recordingAvailable: boolean;
  readonly maxUploadSizeBytes: number;
}

/** What the plan of the customer allows. */
export interface PlanAbilities {
  readonly recording: boolean;
}

const MIB = 1024 * 1024;

/** What an organization has until its owner changes something. */
export const DEFAULT_SETTINGS: SettingsState = {
  singleDevice: false,
  maxUploadSizeBytes: 100 * MIB,
  callsEnabled: true,
  videoEnabled: true,
  groupCallsEnabled: true,
  screenSharingEnabled: true,
  maxCallParticipants: 50,
  recordingEnabled: false,
  recordingRetentionDays: null,
  secondStepRequired: false,
};

/** The names of the settings that get another value. */
export function changedIn(
  before: SettingsValues,
  changes: SettingsChanges,
): (keyof SettingsValues)[] {
  return (Object.keys(changes) as (keyof SettingsValues)[]).filter(
    (name) => changes[name] !== undefined && changes[name] !== before[name],
  );
}

/** Whether recording goes off and nothing else changes. That still works when the plan has ended. */
export function isOnlyRecordingOff(changes: SettingsChanges): boolean {
  const sent = Object.entries(changes).filter(([, v]) => v !== undefined);
  return sent.length === 1 && changes.recordingEnabled === false;
}

/**
 * The settings after a change. Recording can always be switched off.
 *
 * @throws UploadLimitTooHighError
 * @throws NoRecorderError when recording is switched on, and nothing could record.
 * @throws FeatureNotInPlanError when recording is switched on, and the plan doesn't have it.
 */
export function changedSettings(
  before: SettingsState,
  changes: SettingsChanges,
  {
    server,
    plan,
    now,
  }: { server: ServerAbilities; plan: PlanAbilities; now: Date },
): SettingsState {
  const { maxUploadSizeBytes = 0 } = changes;
  if (maxUploadSizeBytes > server.maxUploadSizeBytes)
    throw new UploadLimitTooHighError();
  const changed = changedIn(before, changes);
  const isSwitched = changed.includes("recordingEnabled");
  if (isSwitched && changes.recordingEnabled === true) {
    if (!server.recordingAvailable) throw new NoRecorderError();
    if (!plan.recording) throw new FeatureNotInPlanError();
  }
  return {
    ...before,
    ...Object.fromEntries(changed.map((name) => [name, changes[name]])),
    ...(isSwitched
      ? { recordingChangedAt: laterThan(before.recordingChangedAt, now) }
      : {}),
  };
}

/** The time names the change, so no two changes have the same, also when a clock was set back. */
function laterThan(before: Date | undefined, now: Date): Date {
  return before === undefined || now > before
    ? now
    : new Date(before.getTime() + 1);
}
