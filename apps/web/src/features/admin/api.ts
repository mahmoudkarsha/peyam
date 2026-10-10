import { useQuery } from '@tanstack/react-query';
import type { OrgSettings } from '@messenger/shared';
import { api } from '@/lib/api';
import { authClient, unwrap } from '@/lib/auth';

export type OrgRoleName = 'owner' | 'admin' | 'member';

export interface AdminMember {
  userId: string;
  memberId: string;
  name: string;
  email: string;
  image: string | null;
  handle: string | null;
  bio: string | null;
  role: string;
  online: boolean;
  lastSeen: string | null;
  canCreateGroups: boolean;
}

export interface OrgStats {
  members: number;
  online: number;
  conversations: number;
  messages24h: number;
}

export interface Invitation {
  id: string;
  email: string;
  role: string;
  status: 'pending' | 'accepted' | 'rejected' | 'canceled' | string;
  expiresAt: string | Date;
  createdAt?: string | Date;
}

export const adminKeys = {
  stats: ['admin', 'stats'] as const,
  members: ['admin', 'members'] as const,
  settings: ['admin', 'settings'] as const,
  invitations: (orgId: string) => ['admin', 'invitations', orgId] as const,
};

export const useOrgStats = () => useQuery({ queryKey: adminKeys.stats, queryFn: () => api<OrgStats>('/org/stats') });

export const useMembers = () =>
  useQuery({ queryKey: adminKeys.members, queryFn: () => api<AdminMember[]>('/members') });

export const useOrgSettings = () =>
  useQuery({ queryKey: adminKeys.settings, queryFn: () => api<OrgSettings>('/org/settings') });

export const useInvitations = (orgId: string) =>
  useQuery({
    queryKey: adminKeys.invitations(orgId),
    queryFn: async () => {
      const list = await unwrap(authClient.organization.listInvitations({ query: { organizationId: orgId } }));
      return (list ?? []) as unknown as Invitation[];
    },
  });

export function inviteMember(email: string, role: OrgRoleName, organizationId: string, resend = false) {
  return unwrap(authClient.organization.inviteMember({ email, role, organizationId, resend }));
}

export function cancelInvitation(invitationId: string) {
  return unwrap(authClient.organization.cancelInvitation({ invitationId }));
}
