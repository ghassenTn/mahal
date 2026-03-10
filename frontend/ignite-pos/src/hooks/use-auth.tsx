import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  apiLogin,
  apiMe,
  apiRegister,
  clearTokens,
  getAccessToken,
  setTokens,
  type UserInfo,
} from "@/lib/api";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface AuthState {
  user: UserInfo | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  /** Login with shop_code + username + password (3-field login). */
  login: (shopCode: string, username: string, password: string) => Promise<UserInfo>;
  register: (username: string, password: string, shopName: string) => Promise<{ shopCode: string }>;
  logout: () => void;
  /** Re-fetch /me — call after switching shop or updating tokens. */
  refreshUser: () => Promise<void>;
  /** Replace tokens and refresh user state (used after shop switch/create). */
  replaceTokensAndRefresh: (access: string, refresh: string) => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // On mount — try to restore session from stored token
  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    apiMe()
      .then(setUser)
      .catch(() => {
        clearTokens();
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = useCallback(async (shopCode: string, username: string, password: string): Promise<UserInfo> => {
    const tokens = await apiLogin(shopCode, username, password);
    setTokens(tokens.access, tokens.refresh);
    const me = await apiMe();
    setUser(me);
    return me;
  }, []);

  const register = useCallback(
    async (username: string, password: string, shopName: string) => {
      const result = await apiRegister(username, password, shopName);
      setTokens(result.access, result.refresh);
      const me = await apiMe();
      setUser(me);
      return { shopCode: result.shop_code };
    },
    [],
  );

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await apiMe();
    setUser(me);
  }, []);

  const replaceTokensAndRefresh = useCallback(async (access: string, refresh: string) => {
    setTokens(access, refresh);
    const me = await apiMe();
    setUser(me);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      isLoading,
      isAuthenticated: user !== null,
      login,
      register,
      logout,
      refreshUser,
      replaceTokensAndRefresh,
    }),
    [user, isLoading, login, register, logout, refreshUser, replaceTokensAndRefresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
