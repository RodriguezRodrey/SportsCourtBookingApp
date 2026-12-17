// src/context/auth.tsx
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Platform } from "react-native";

import { getUserById } from "@/database/db";
import type { User } from "@/database/types";

const SESSION_KEY = "session_user_id";

// SecureStore doesn't exist on web, so fall back to localStorage there.
const storage = {
  async get(): Promise<string | null> {
    if (Platform.OS === "web") return globalThis.localStorage?.getItem(SESSION_KEY) ?? null;
    return SecureStore.getItemAsync(SESSION_KEY);
  },
  async set(value: string): Promise<void> {
    if (Platform.OS === "web") return globalThis.localStorage?.setItem(SESSION_KEY, value);
    await SecureStore.setItemAsync(SESSION_KEY, value);
  },
  async clear(): Promise<void> {
    if (Platform.OS === "web") return globalThis.localStorage?.removeItem(SESSION_KEY);
    await SecureStore.deleteItemAsync(SESSION_KEY);
  },
};

interface AuthContextValue {
  user: User | null;
  /** true until the saved session has been checked on app start */
  isRestoring: boolean;
  setUser: (user: User | null) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);

  // Restore the saved session once. The database is already initialised
  // because AuthProvider is only rendered after initDatabase() finishes.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await storage.get();
        if (!saved) return;
        const restored = await getUserById(Number(saved));
        if (!active) return;
        if (restored) setUserState(restored);
        else await storage.clear(); // user was deleted
      } catch (e) {
        console.warn("Could not restore session", e);
      } finally {
        if (active) setIsRestoring(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Same signature as before, so login.tsx and register.tsx need no changes.
  const setUser = useCallback((next: User | null) => {
    setUserState(next);
    (next ? storage.set(String(next.id)) : storage.clear()).catch((e) =>
      console.warn("Could not save session", e),
    );
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    router.replace("/login");
  }, [setUser]);

  return (
    <AuthContext.Provider value={{ user, isRestoring, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}