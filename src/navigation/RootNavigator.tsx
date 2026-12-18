import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { isAllowedEmail } from "../config/auth";
import LoginScreen from "../screens/LoginScreen";
import DashboardScreen from "../screens/DashboardScreen";
import type { AppRoute } from "../types/auth";

function readBrowserPath(): AppRoute {
  if (Platform.OS !== "web" || typeof window === "undefined") {
    return "/dashboard";
  }
  const normalized = window.location.pathname.replace(/\/+$/, "") || "/";
  if (normalized === "/admin") return "/admin";
  if (normalized === "/dashboard") return "/dashboard";
  return "/login";
}

function syncBrowserUrl(targetRoute: AppRoute, replace = false) {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  const current = window.location.pathname.replace(/\/+$/, "") || "/";
  if (current === targetRoute) return;
  if (replace) {
    window.history.replaceState(null, "", targetRoute);
  } else {
    window.history.pushState(null, "", targetRoute);
  }
}

export default function RootNavigator() {
  const { user, role, initializing } = useAuth();
  const [route, setRoute] = useState<AppRoute>(() => readBrowserPath());
  const [routeNotice, setRouteNotice] = useState<string | null>(null);

  const isAuthorizedSession = Boolean(user && isAllowedEmail(user.email));

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const handlePopState = () => {
      setRoute(readBrowserPath());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (initializing) return;

    if (!isAuthorizedSession) {
      if (Platform.OS === "web" && typeof window !== "undefined") {
        const attempted = window.location.pathname.replace(/\/+$/, "") || "/";
        if (attempted === "/dashboard" || attempted === "/admin") {
          setRouteNotice(
            "Please sign in with your @hbplus.fit account to access that page."
          );
        }
      }
      setRoute("/login");
      syncBrowserUrl("/login", true);
      return;
    }

    // Authenticated user on /login or root -> redirect to /dashboard
    if (route === "/login") {
      setRoute("/dashboard");
      syncBrowserUrl("/dashboard", true);
      return;
    }

    // Role-based guard: non-admin users cannot stay on /admin
    if (route === "/admin" && role !== "admin") {
      setRouteNotice(
        "Admin access required. You are signed in with a standard User role."
      );
      setRoute("/dashboard");
      syncBrowserUrl("/dashboard", true);
    }
  }, [initializing, isAuthorizedSession, route, role]);

  const navigate = useCallback(
    (nextRoute: AppRoute) => {
      if (!isAuthorizedSession) {
        setRoute("/login");
        syncBrowserUrl("/login", true);
        return;
      }
      if (nextRoute === "/admin" && role !== "admin") {
        setRouteNotice(
          "Admin access required. You are signed in with a standard User role."
        );
        return;
      }
      setRouteNotice(null);
      setRoute(nextRoute);
      syncBrowserUrl(nextRoute, false);
    },
    [isAuthorizedSession, role]
  );

  if (initializing) {
    return (
      <View style={styles.loadingScreen}>
        <View style={styles.loadingBadge}>
          <Text style={styles.loadingLogo}>HB+</Text>
        </View>
        <ActivityIndicator size="large" color="#2457d6" />
        <Text style={styles.loadingText}>Verifying workspace session...</Text>
      </View>
    );
  }

  if (!isAuthorizedSession) {
    return (
      <LoginScreen
        initialNotice={routeNotice}
        onClearNotice={() => setRouteNotice(null)}
      />
    );
  }

  const activeRoute: AppRoute =
    route === "/admin" && role === "admin" ? "/admin" : "/dashboard";

  return (
    <DashboardScreen
      activeRoute={activeRoute}
      onNavigate={navigate}
      routeNotice={routeNotice}
      onDismissNotice={() => setRouteNotice(null)}
    />
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    minHeight: "100%",
    backgroundColor: "#f4f7fb",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 16,
  },
  loadingBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "#eaf1ff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  loadingLogo: {
    color: "#2457d6",
    fontSize: 20,
    fontWeight: "800",
  },
  loadingText: {
    color: "#475467",
    fontSize: 14,
    fontWeight: "600",
  },
});
