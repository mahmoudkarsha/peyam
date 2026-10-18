import type { MemberProfile, OrgSettings, RecordingNotice } from '@messenger/shared';

/** Response of GET /api/me. */
export interface Me {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    locale: string;
    isPlatformAdmin: boolean;
  };
  sessionId: string;
  /** set while a platform admin is impersonating this user */
  impersonatedBy: string | null;
  memberships: { orgId: string; name: string; slug: string; role: string }[];
  active: {
    org: { id: string; name: string; slug: string; logo: string | null } | null;
    role: string;
    settings: OrgSettings & { suspended: boolean };
    profile: MemberProfile;
    permissions: { isOrgAdmin: boolean; isOwner: boolean; canCreateGroups: boolean };
    /** Set until the member acknowledges the current call-recording setting. */
    recordingNotice?: RecordingNotice | null;
  } | null;
}
