import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AuthUser, UserRole } from "@/api/types";
import {
  clearTokens,
  fetchAuthMe,
  getStoredAccessToken,
  loginRequest,
  logoutRequest,
  setTokens,
} from "@/api/client";

const USER_KEY = "gym_user";
const PERM_KEY = "gym_permissions";
const MEMBER_ID_KEY = "gym_member_id";
const TRAINER_ID_KEY = "gym_trainer_id";

function loadUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

function loadJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function saveUser(user: AuthUser | null) {
  if (!user) localStorage.removeItem(USER_KEY);
  else localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function saveAux(permissions: string[], memberId: string | null, trainerId: string | null) {
  localStorage.setItem(PERM_KEY, JSON.stringify(permissions));
  if (memberId) localStorage.setItem(MEMBER_ID_KEY, memberId);
  else localStorage.removeItem(MEMBER_ID_KEY);
  if (trainerId) localStorage.setItem(TRAINER_ID_KEY, trainerId);
  else localStorage.removeItem(TRAINER_ID_KEY);
}

function clearAux() {
  localStorage.removeItem(PERM_KEY);
  localStorage.removeItem(MEMBER_ID_KEY);
  localStorage.removeItem(TRAINER_ID_KEY);
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  permissions: string[];
  memberId: string | null;
  trainerId: string | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  isAdmin: boolean;
  isStaff: boolean;
  canAccessStaff: boolean;
  hasPermission: (code: string) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>(() => loadJson<string[]>(PERM_KEY) ?? []);
  const [memberId, setMemberId] = useState<string | null>(() => localStorage.getItem(MEMBER_ID_KEY));
  const [trainerId, setTrainerId] = useState<string | null>(() => localStorage.getItem(TRAINER_ID_KEY));
  const [loading, setLoading] = useState(true);

  const applyMe = useCallback((me: Awaited<ReturnType<typeof fetchAuthMe>>) => {
    saveUser(me.user);
    setUser(me.user);
    setPermissions(me.permissions);
    setMemberId(me.memberId);
    setTrainerId(me.trainerId);
    saveAux(me.permissions, me.memberId, me.trainerId);
  }, []);

  const refreshMe = useCallback(async () => {
    const me = await fetchAuthMe();
    applyMe(me);
  }, [applyMe]);

  useEffect(() => {
    const token = getStoredAccessToken();
    const u = loadUser();
    if (!token || !u) {
      clearTokens();
      saveUser(null);
      clearAux();
      setUser(null);
      setPermissions([]);
      setMemberId(null);
      setTrainerId(null);
      setLoading(false);
      return;
    }
    setUser(u);
    setPermissions(loadJson<string[]>(PERM_KEY) ?? []);
    setMemberId(localStorage.getItem(MEMBER_ID_KEY));
    setTrainerId(localStorage.getItem(TRAINER_ID_KEY));
    let cancelled = false;
    (async () => {
      try {
        const me = await fetchAuthMe();
        if (!cancelled) applyMe(me);
      } catch {
        if (!cancelled) {
          clearTokens();
          saveUser(null);
          clearAux();
          setUser(null);
          setPermissions([]);
          setMemberId(null);
          setTrainerId(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyMe]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await loginRequest(email, password);
      setTokens(res.accessToken, res.refreshToken);
      const me = await fetchAuthMe();
      applyMe(me);
      return me.user;
    },
    [applyMe]
  );

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      /* ignore */
    }
    clearTokens();
    saveUser(null);
    clearAux();
    setUser(null);
    setPermissions([]);
    setMemberId(null);
    setTrainerId(null);
  }, []);

  const isAdmin = user?.role === "ADMIN";
  const isStaff = user?.role === "STAFF";
  const canAccessStaff = user?.role === "ADMIN" || user?.role === "STAFF";

  const hasPermission = useCallback(
    (code: string) => permissions.includes(code),
    [permissions]
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      permissions,
      memberId,
      trainerId,
      login,
      logout,
      refreshMe,
      isAdmin,
      isStaff,
      canAccessStaff,
      hasPermission,
    }),
    [
      user,
      loading,
      permissions,
      memberId,
      trainerId,
      login,
      logout,
      refreshMe,
      isAdmin,
      isStaff,
      canAccessStaff,
      hasPermission,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function useRole(): UserRole | null {
  return useAuth().user?.role ?? null;
}
