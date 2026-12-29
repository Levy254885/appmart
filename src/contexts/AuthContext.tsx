"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase/client";
import { endSession } from "@/lib/auth/client";

interface AuthState {
  user: User | null;
  loading: boolean;
  configured: boolean;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState>({ user: null, loading: true, configured: true, logout: async () => {} });
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);

  useEffect(() => {
    try {
      return onAuthStateChanged(getClientAuth(), (u) => {
        setUser(u);
        setLoading(false);
      });
    } catch {
      setConfigured(false); // Firebase client env vars missing
      setLoading(false);
    }
  }, []);

  const value = useMemo<AuthState>(
    () => ({ user, loading, configured, logout: async () => { await endSession(); window.location.assign("/"); } }),
    [user, loading, configured],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
