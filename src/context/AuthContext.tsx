import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { Platform } from "react-native";
import { auth } from "../config/firebase";
import { ACCESS_RESTRICTED_ERROR, isAllowedEmail } from "../config/auth";
import { syncUserProfile } from "../services/userService";
import type { UserProfile, UserRole } from "../types/auth";

type AuthContextValue = {
  user: User | null;
  profile: UserProfile | null;
  role: UserRole;
  initializing: boolean;
  profileSyncing: boolean;
  profileSyncError: string | null;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: (idToken?: string | null) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function decodeJwtPayload(token: string): Record<string, unknown> {
  const payloadPart = token.split(".")[1];
  if (!payloadPart) {
    throw new Error("Invalid Google ID token.");
  }

  const base64 = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);

  if (typeof globalThis.atob === "function") {
    return JSON.parse(globalThis.atob(padded)) as Record<string, unknown>;
  }

  // Fallback UTF-8/ASCII base64 decoder for runtimes without global atob.
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let output = "";
  for (let i = 0; i < padded.length; i += 4) {
    const a = chars.indexOf(padded[i]);
    const b = chars.indexOf(padded[i + 1]);
    const c = padded[i + 2] === "=" ? 0 : chars.indexOf(padded[i + 2]);
    const d = padded[i + 3] === "=" ? 0 : chars.indexOf(padded[i + 3]);
    const bits = (a << 18) | (b << 12) | (c << 6) | d;
    output += String.fromCharCode((bits >> 16) & 255);
    if (padded[i + 2] !== "=") output += String.fromCharCode((bits >> 8) & 255);
    if (padded[i + 3] !== "=") output += String.fromCharCode(bits & 255);
  }
  return JSON.parse(output) as Record<string, unknown>;
}

export function formatAuthError(error: unknown): string {
  if (error instanceof Error && error.message === ACCESS_RESTRICTED_ERROR) {
    return ACCESS_RESTRICTED_ERROR;
  }

  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";

  switch (code) {
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Sign-in was cancelled. Please choose your @hbplus.fit account to continue.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google sign-in popup. Please allow popups and try again.";
    case "auth/network-request-failed":
      return "Network error while contacting Google/Firebase. Check your internet connection.";
    case "auth/unauthorized-domain":
      return "This domain is not authorized in Firebase Authentication settings.";
    case "auth/operation-not-allowed":
      return "Google sign-in is not enabled in Firebase Authentication.";
    default:
      return error instanceof Error && error.message
        ? error.message
        : "Unable to sign in. Please try again.";
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [profileSyncing, setProfileSyncing] = useState(false);
  const [profileSyncError, setProfileSyncError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const loadProfile = useCallback(async (firebaseUser: User) => {
    setProfileSyncing(true);
    const { profile: nextProfile, syncError } =
      await syncUserProfile(firebaseUser);
    setProfile(nextProfile);
    setProfileSyncError(syncError);
    setProfileSyncing(false);
  }, []);

  useEffect(() => {
    let active = true;

    if (Platform.OS === "web") {
      void getRedirectResult(auth)
        .then(async (result) => {
          if (!active || !result) return;
          if (!isAllowedEmail(result.user.email)) {
            await signOut(auth);
            if (active) setAuthError(ACCESS_RESTRICTED_ERROR);
          }
        })
        .catch((error: unknown) => {
          if (active) setAuthError(formatAuthError(error));
        });
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      if (!active) return;

      // Fail closed if a session exists for an account outside the approved domain.
      if (nextUser && !isAllowedEmail(nextUser.email)) {
        void signOut(auth);
        setUser(null);
        setProfile(null);
        setProfileSyncError(null);
        setInitializing(false);
        return;
      }

      setUser(nextUser);

      if (!nextUser) {
        setProfile(null);
        setProfileSyncError(null);
        setInitializing(false);
        return;
      }

      void loadProfile(nextUser).finally(() => {
        if (active) setInitializing(false);
      });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadProfile]);

  const signInWithGoogle = useCallback(async (idToken?: string | null) => {
    try {
      if (Platform.OS === "web") {
        setAuthError(null);
        const provider = new GoogleAuthProvider();
        provider.addScope("email");
        provider.addScope("profile");
        provider.setCustomParameters({ prompt: "select_account" });

        try {
          const result = await signInWithPopup(auth, provider);
          if (!isAllowedEmail(result.user.email)) {
            await signOut(auth);
            throw new Error(ACCESS_RESTRICTED_ERROR);
          }
          return;
        } catch (popupError: unknown) {
          const code =
            typeof popupError === "object" &&
            popupError !== null &&
            "code" in popupError
              ? String((popupError as { code?: unknown }).code)
              : "";
          if (code === "auth/popup-blocked") {
            await signInWithRedirect(auth, provider);
            return;
          }
          throw popupError;
        }
      }

      if (!idToken) {
        throw new Error(
          "Google did not return an ID token. Check your OAuth client configuration."
        );
      }

      // Decode only for an early client-side UX check; Firebase verifies the signature.
      const payload = decodeJwtPayload(idToken);
      const tokenEmail =
        typeof payload.email === "string" ? payload.email : null;
      if (!isAllowedEmail(tokenEmail)) {
        throw new Error(ACCESS_RESTRICTED_ERROR);
      }

      const credential = GoogleAuthProvider.credential(idToken);
      const result = await signInWithCredential(auth, credential);
      if (!isAllowedEmail(result.user.email)) {
        await signOut(auth);
        throw new Error(ACCESS_RESTRICTED_ERROR);
      }
    } catch (error: unknown) {
      throw new Error(formatAuthError(error));
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setProfile(null);
    setProfileSyncError(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await loadProfile(auth.currentUser);
  }, [loadProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      role: profile?.role ?? "user",
      initializing,
      profileSyncing,
      profileSyncError,
      authError,
      clearAuthError,
      signInWithGoogle,
      logout,
      refreshProfile,
    }),
    [
      user,
      profile,
      initializing,
      profileSyncing,
      profileSyncError,
      authError,
      clearAuthError,
      signInWithGoogle,
      logout,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return value;
}
