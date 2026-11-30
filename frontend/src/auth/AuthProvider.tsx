import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { onAuthStateChanged, signOut, User as FirebaseUser } from "@firebase/auth";
import { Navigate, useLocation } from "react-router-dom";
import { auth } from "../lib/firebase";
import { api } from "../lib/api";
import type { AppUser } from "../lib/types";

interface AuthState {
  // Firebase is the source of truth for "signed in"; `user` is our own record.
  firebaseUser: FirebaseUser | null;
  user: AppUser | null;
  loading: boolean;
  error: string | null;
  setUser: (user: AppUser) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Sign-up sets the user from PUT /api/me while the GET started by the auth listener
  // may still be in flight; a newer write wins over an older response.
  const seq = useRef(0);

  const setUserNow = useCallback((next: AppUser | null) => {
    seq.current += 1;
    setUser(next);
  }, []);

  const refreshUser = useCallback(async () => {
    const mine = ++seq.current;
    if (!auth.currentUser) {
      setUser(null);
      return;
    }
    try {
      // GET /api/me creates the record on first sign-in (including Google sign-in).
      const me = await api.getMe();
      if (mine === seq.current) setUser(me);
      setError(null);
    } catch {
      if (mine === seq.current) setUser(null);
      setError("Signed in, but your account couldn't be loaded. Try again shortly.");
    }
  }, []);

  useEffect(
    () =>
      onAuthStateChanged(auth, async (fbUser) => {
        setFirebaseUser(fbUser);
        if (fbUser) {
          await refreshUser();
        } else {
          setUserNow(null);
          setError(null);
        }
        setLoading(false);
      }),
    [refreshUser, setUserNow],
  );

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        user,
        loading,
        error,
        setUser: setUserNow,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
};

// Route guard: signed-out visitors go to the home page with the login dialog open,
// and come back here after signing in.
export const RequireAuth = ({ children }: { children: ReactNode }) => {
  const { firebaseUser, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center font-sserif text-gray-500">
        Loading…
      </div>
    );
  }
  if (!firebaseUser) {
    return <Navigate to="/" replace state={{ login: true, from: location.pathname }} />;
  }
  return <>{children}</>;
};
