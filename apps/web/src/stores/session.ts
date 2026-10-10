import { create } from 'zustand';
import { api, ApiError } from '@/lib/api';
import { authClient } from '@/lib/auth';
import { closeDb, openDb } from '@/lib/db';
import { socket } from '@/lib/socket';
import type { Me } from '@/lib/types';

interface SessionState {
  me: Me | null;
  status: 'loading' | 'authenticated' | 'anonymous';
  load: () => Promise<Me | null>;
  switchOrg: (orgId: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Called when the server revokes this session (force-logout). */
  forceLogout: (reason: string) => void;
  logoutReason: string | null;
}

export const useSession = create<SessionState>((set, get) => ({
  me: null,
  status: 'loading',
  logoutReason: null,

  async load() {
    try {
      const me = await api<Me>('/me');
      openDb(me.user.id);
      set({ me, status: 'authenticated' });
      return me;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        set({ me: null, status: 'anonymous' });
        return null;
      }
      throw err;
    }
  },

  async switchOrg(orgId) {
    await authClient.organization.setActive({ organizationId: orgId });
    socket.disconnect();
    await get().load();
  },

  async signOut() {
    socket.disconnect();
    await authClient.signOut().catch(() => undefined);
    closeDb();
    set({ me: null, status: 'anonymous', logoutReason: null });
  },

  forceLogout(reason) {
    socket.disconnect();
    closeDb();
    set({ me: null, status: 'anonymous', logoutReason: reason });
  },
}));

export const useMe = () => useSession((s) => s.me);
export const useActiveOrgId = () => useSession((s) => s.me?.active?.org?.id ?? null);
