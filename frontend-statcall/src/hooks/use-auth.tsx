import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";

type AuthContextType = {
  user: any | null;
  loading: boolean;
  login: (userData: any, token?: string) => void;
  logout: () => void;
  refreshUser: (overrideUserId?: string | number) => Promise<any | null>;
};

const defaultContext: AuthContextType = {
  user: null,
  loading: false,
  login: () => {},
  logout: () => {},
  refreshUser: async () => null,
};

const AuthContext = createContext<AuthContextType>(defaultContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async (overrideUserId?: string | number) => {
    try {
      const savedRaw = localStorage.getItem("user_session");
      const savedUser = savedRaw ? JSON.parse(savedRaw) : null;
      const targetId = overrideUserId ?? savedUser?.id;

      if (!targetId) {
        return null;
      }

      const res = await fetch(`http://localhost:8000/api/users/${targetId}`, {
        headers: { Accept: "application/json" },
      });

      if (!res.ok) {
        return savedUser;
      }

      const freshData = await res.json();
      const mergedUser = {
        ...(savedUser || {}),
        ...(freshData?.user ?? freshData),
      };

      setUser(mergedUser);
      localStorage.setItem("user_session", JSON.stringify(mergedUser));
      return mergedUser;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;

    const initSession = async () => {
      try {
        const saved = localStorage.getItem("user_session");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (active) {
            setUser(parsed);
          }
          await refreshUser(parsed?.id);
        }
      } catch {
        localStorage.removeItem("user_session");
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    initSession();

    return () => {
      active = false;
    };
  }, [refreshUser]);

  const login = (userData: any) => {
    setUser(userData);
    if (userData) {
      localStorage.setItem("user_session", JSON.stringify(userData));
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("user_session");
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    return defaultContext;
  }
  return context;
};