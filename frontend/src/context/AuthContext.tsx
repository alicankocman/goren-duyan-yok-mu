'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import type { Profile, SessionUser } from '@/lib/types';

interface AuthValue {
  user: SessionUser | null;
  profile: Profile | null;
  setProfile: (p: Profile | null) => void;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  supports: Set<string>;
  markSupport: (postId: string, on: boolean) => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [supports, setSupports] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);

  const loadUserData = useCallback(async () => {
    try {
      const [me, sup] = await Promise.all([api.getMe(), api.getMySupports()]);
      setProfile(me.profile);
      setSupports(new Set(sup.postIds));
    } catch {
      /* oturum gecersiz */
    }
  }, []);

  useEffect(() => {
    api.auth.getSession().then(async (s) => {
      if (s) {
        setUser(s.user);
        await loadUserData();
      }
      setReady(true);
    });
  }, [loadUserData]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const s = await api.auth.signIn({ email, password });
      setUser(s.user);
      await loadUserData();
    },
    [loadUserData],
  );

  const signOut = useCallback(() => {
    api.auth.signOut();
    setUser(null);
    setProfile(null);
    setSupports(new Set());
  }, []);

  const markSupport = useCallback((postId: string, on: boolean) => {
    setSupports((prev) => {
      const n = new Set(prev);
      if (on) n.add(postId);
      else n.delete(postId);
      return n;
    });
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ user, profile, setProfile, ready, signIn, signOut, supports, markSupport, refreshProfile: loadUserData }),
    [user, profile, ready, signIn, signOut, supports, markSupport, loadUserData],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth yalnızca <AuthProvider> içinde kullanılabilir');
  return ctx;
}
