import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Google from "expo-auth-session/providers/google";
import { ACCESS_RESTRICTED_ERROR, ALLOWED_DOMAIN } from "../config/auth";
import { useAuth } from "../context/AuthContext";
import AlertBanner from "../components/AlertBanner";
import GoogleMark from "../components/GoogleMark";

WebBrowser.maybeCompleteAuthSession();

interface LoginScreenProps {
  initialNotice?: string | null;
  onClearNotice?: () => void;
}

export default function LoginScreen({
  initialNotice,
  onClearNotice,
}: LoginScreenProps) {
  const { signInWithGoogle, authError, clearAuthError } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 900;

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    scopes: ["openid", "profile", "email"],
    extraParams: { prompt: "select_account" },
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const displayedError = error || authError || "";

  useEffect(() => {
    if (Platform.OS === "web" || !response) return;

    if (response.type === "cancel" || response.type === "dismiss") {
      setLoading(false);
      return;
    }

    if (response.type === "error") {
      setError(
        response.error?.message ||
          "Google sign-in failed. Please try again with your official email."
      );
      setLoading(false);
      return;
    }

    if (response.type !== "success") {
      setLoading(false);
      return;
    }

    const token = response.params.id_token;
    if (!token) {
      setError("Google sign-in did not return an ID token.");
      setLoading(false);
      return;
    }

    setLoading(true);
    signInWithGoogle(token)
      .catch((e: unknown) => {
        const message =
          e instanceof Error ? e.message : "Unable to sign in.";
        setError(message);
      })
      .finally(() => setLoading(false));
  }, [response, signInWithGoogle]);

  async function handleLogin() {
    setError("");
    clearAuthError();
    onClearNotice?.();
    setLoading(true);
    try {
      if (Platform.OS === "web") {
        await signInWithGoogle();
      } else {
        await promptAsync();
      }
    } catch (e: unknown) {
      const message =
        e instanceof Error
          ? e.message
          : "Unable to sign in. Please try again.";
      setError(message);
      setLoading(false);
    } finally {
      if (Platform.OS === "web") {
        setLoading(false);
      }
    }
  }

  const nativeNotReady = Platform.OS !== "web" && !request;

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.shell, isWide && styles.shellWide]}>
        {isWide && (
          <View style={styles.heroPanel}>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>INTERNAL ACCESS PORTAL</Text>
            </View>
            <Text style={styles.heroTitle}>
              Secure workspace for{" "}
              <Text style={styles.heroHighlight}>HBPlus</Text> teams.
            </Text>
            <Text style={styles.heroCopy}>
              Authenticate seamlessly with Google OAuth 2.0. Access is
              exclusively restricted to verified @{ALLOWED_DOMAIN} company
              accounts.
            </Text>
            <View style={styles.featureList}>
              <View style={styles.featureItem}>
                <View style={styles.featureDot} />
                <Text style={styles.featureText}>
                  Strict @{ALLOWED_DOMAIN} email domain enforcement
                </Text>
              </View>
              <View style={styles.featureItem}>
                <View style={styles.featureDot} />
                <Text style={styles.featureText}>
                  Protected routes &amp; role-based access control
                </Text>
              </View>
              <View style={styles.featureItem}>
                <View style={styles.featureDot} />
                <Text style={styles.featureText}>
                  Unified experience across Web, Android, and iOS
                </Text>
              </View>
            </View>
          </View>
        )}

        <View style={[styles.card, isWide && styles.cardWide]}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>HB+</Text>
          </View>
          <Text style={styles.eyebrow}>HBPLUS WORKSPACE</Text>
          <Text style={styles.title}>Sign in to Portal</Text>
          <Text style={styles.subtitle}>
            Use your official @{ALLOWED_DOMAIN} Google account to access your
            protected dashboard.
          </Text>

          {!!initialNotice && !displayedError && (
            <View style={styles.bannerSlot}>
              <AlertBanner
                variant="info"
                message={initialNotice}
                onDismiss={onClearNotice}
              />
            </View>
          )}

          {!!displayedError && (
            <View style={styles.bannerSlot}>
              <AlertBanner
                variant="error"
                title={
                  displayedError === ACCESS_RESTRICTED_ERROR
                    ? "Access Restricted"
                    : "Sign-In Notice"
                }
                message={displayedError}
                onDismiss={() => {
                  setError("");
                  clearAuthError();
                }}
              />
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Login with Google"
            disabled={loading || nativeNotReady}
            onPress={handleLogin}
            style={({ pressed }) => [
              styles.button,
              pressed && styles.pressed,
              (loading || nativeNotReady) && styles.disabled,
            ]}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <GoogleMark />
            )}
            <Text style={styles.buttonText}>
              {loading ? "Signing you in..." : "Login with Google"}
            </Text>
          </Pressable>

          <View style={styles.domainPill}>
            <View style={styles.domainDot} />
            <Text style={styles.domainText}>
              Authorized domain: @{ALLOWED_DOMAIN}
            </Text>
          </View>

          <Text style={styles.helperText}>
            Personal accounts (such as @gmail.com) will be automatically blocked
            after verification.
          </Text>
        </View>
      </View>

      <Text style={styles.footer}>
        HBPlus Domain Auth · Protected by Google OAuth 2.0 &amp; Firebase
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    minHeight: "100%",
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 36,
  },
  shell: {
    width: "100%",
    maxWidth: 460,
    alignItems: "center",
    justifyContent: "center",
  },
  shellWide: {
    maxWidth: 980,
    flexDirection: "row",
    alignItems: "stretch",
    gap: 36,
  },
  heroPanel: {
    flex: 1,
    backgroundColor: "#0f172a",
    borderRadius: 24,
    padding: 40,
    justifyContent: "center",
    shadowColor: "#0f172a",
    shadowOpacity: 0.14,
    shadowRadius: 30,
    elevation: 6,
  },
  heroBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(59, 130, 246, 0.18)",
    borderWidth: 1,
    borderColor: "rgba(96, 165, 250, 0.35)",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 20,
  },
  heroBadgeText: {
    color: "#93c5fd",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  heroTitle: {
    color: "#f8fafc",
    fontSize: 34,
    lineHeight: 42,
    fontWeight: "800",
    marginBottom: 16,
  },
  heroHighlight: {
    color: "#60a5fa",
  },
  heroCopy: {
    color: "#cbd5e1",
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 28,
  },
  featureList: {
    gap: 14,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  featureDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#38bdf8",
  },
  featureText: {
    color: "#e2e8f0",
    fontSize: 14,
    fontWeight: "500",
    flex: 1,
  },
  card: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: "#ffffff",
    borderRadius: 24,
    paddingHorizontal: 28,
    paddingVertical: 36,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4,
  },
  cardWide: {
    width: 430,
    justifyContent: "center",
  },
  logo: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: "#eff6ff",
    borderWidth: 1,
    borderColor: "#dbeafe",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  logoText: {
    color: "#1d4ed8",
    fontSize: 22,
    fontWeight: "800",
  },
  eyebrow: {
    color: "#475569",
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: "800",
    marginBottom: 8,
  },
  title: {
    color: "#0f172a",
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 10,
    textAlign: "center",
  },
  subtitle: {
    color: "#64748b",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 24,
  },
  bannerSlot: {
    width: "100%",
    marginBottom: 18,
  },
  button: {
    width: "100%",
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: "#1d4ed8",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 18,
    shadowColor: "#1d4ed8",
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 2,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.65,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  domainPill: {
    marginTop: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  domainDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#10b981",
  },
  domainText: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "600",
  },
  helperText: {
    color: "#94a3b8",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 14,
  },
  footer: {
    color: "#64748b",
    fontSize: 12,
    marginTop: 28,
    textAlign: "center",
  },
});
