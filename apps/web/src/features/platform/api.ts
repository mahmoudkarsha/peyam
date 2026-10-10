import { useQuery } from '@tanstack/react-query';
import type { OrgSettings, OrgSummary } from '@messenger/shared';
import { api } from '@/lib/api';

export interface PlatformStats {
  orgs: number;
  users: number;
  online: number;
  messages24h: number;
}

export type UpdateOrgBody = Partial<OrgSettings> & { name?: string; suspended?: boolean };

export const platformKeys = {
  stats: ['platform', 'stats'] as const,
  orgs: ['platform', 'orgs'] as const,
  org: (id: string) => ['platform', 'org', id] as const,
  users: (page: number, search: string, field: string) => ['platform', 'users', page, search, field] as const,
  usersAll: ['platform', 'users'] as const,
};

export const usePlatformStats = () =>
  useQuery({ queryKey: platformKeys.stats, queryFn: () => api<PlatformStats>('/platform/stats') });

export const useOrgs = () => useQuery({ queryKey: platformKeys.orgs, queryFn: () => api<OrgSummary[]>('/platform/orgs') });

export const useOrg = (id: string) =>
  useQuery({ queryKey: platformKeys.org(id), queryFn: () => api<OrgSummary>(`/platform/orgs/${encodeURIComponent(id)}`) });

export const updateOrg = (id: string, body: UpdateOrgBody) =>
  api<OrgSummary>(`/platform/orgs/${encodeURIComponent(id)}`, { method: 'PATCH', body });

/** "Acme Corp." → "acme-corp" */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
}
