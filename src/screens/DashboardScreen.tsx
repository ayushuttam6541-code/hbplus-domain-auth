import React, { useCallback, useEffect, useState } from "react";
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
import { ALLOWED_DOMAIN } from "../config/auth";
import { useAuth } from "../context/AuthContext";
import { listTeamUsers, updateUserRole } from "../services/userService";
import AlertBanner from "../components/AlertBanner";
import type { AppRoute, UserProfile, UserRole } from "../types/auth";

interface DashboardScreenProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  routeNotice?: string | null;
  onDismissNotice?: () => void;
}

function formatDateTime(value?: string): string {
  if (!value) return "Just now";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "HB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function DashboardScreen({
  activeRoute,
  onNavigate,
  routeNotice,
  onDismissNotice,
}: DashboardScreenProps) {
  const {
    user,
    profile,
    role,
    profileSyncing,
    profileSyncError,
    logout,
    refreshProfile,
  } = useAuth();
  const { width } = useWindowDimensions();
  const isWide = width >= 820;
  const isCompact = width < 520;

  const [loggingOut, setLoggingOut] = useState(false);
  const [teamUsers, setTeamUsers] = useState<UserProfile[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const displayName =
    profile?.displayName ||
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "Team member";
  const email = profile?.email || user?.email || "";
  const isAdmin = role === "admin";

  const loadTeam = useCallback(async () => {
    if (!isAdmin) return;
    setTeamLoading(true);
    setTeamError(null);
    try {
      const users = await listTeamUsers();
      setTeamUsers(users);
    } catch (error: unknown) {
      setTeamError(
        error instanceof Error
          ? error.message
          : "Unable to load team members from Firestore."
      );
    } finally {
      setTeamLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (activeRoute === "/admin" && isAdmin) {
      void loadTeam();
    }
  }, [activeRoute, isAdmin, loadTeam]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleToggleRole(member: UserProfile) {
    const nextRole: UserRole = member.role === "admin" ? "user" : "admin";
    setUpdatingUid(member.uid);
    setTeamError(null);
    try {
      await updateUserRole(member.uid, nextRole);
      setTeamUsers((prev) =>
        prev.map((item) =>
          item.uid === member.uid ? { ...item, role: nextRole } : item
        )
      );
      if (member.uid === user?.uid) {
        await refreshProfile();
      }
    } catch (error: unknown) {
      setTeamError(
        error instanceof Error
          ? error.message
          : "Failed to update role. Check Firestore permissions."
      );
    } finally {
      setUpdatingUid(null);
    }
  }

  const adminCount = teamUsers.filter((u) => u.role === "admin").length;

  return (
    <View style={styles.page}>
      <View style={styles.topbar}>
        <View style={styles.topbarInner}>
          <View style={styles.brandGroup}>
            <View style={styles.brandMark}>
              <Text style={styles.brandMarkText}>HB+</Text>
            </View>
            {!isCompact && (
              <Text style={styles.brandTitle}>HBPlus Portal</Text>
            )}
          </View>

          <View style={styles.navTabs}>
            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate("/dashboard")}
              style={[
                styles.navTab,
                activeRoute === "/dashboard" && styles.navTabActive,
              ]}
            >
              <Text
                style={[
                  styles.navTabText,
                  activeRoute === "/dashboard" && styles.navTabTextActive,
                ]}
              >
                Overview
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate("/admin")}
              style={[
                styles.navTab,
                activeRoute === "/admin" && styles.navTabActive,
                !isAdmin && styles.navTabLocked,
              ]}
            >
              <Text
                style={[
                  styles.navTabText,
                  activeRoute === "/admin" && styles.navTabTextActive,
                  !isAdmin && styles.navTabTextLocked,
                ]}
              >
                {isAdmin ? "Team & Roles" : "Admin Only"}
              </Text>
            </Pressable>
          </View>

          <View style={styles.topActions}>
            {!isCompact && (
              <View style={styles.userPill}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {getInitials(displayName)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.roleBadge,
                    isAdmin ? styles.roleBadgeAdmin : styles.roleBadgeUser,
                  ]}
                >
                  <Text
                    style={[
                      styles.roleBadgeText,
                      isAdmin
                        ? styles.roleBadgeTextAdmin
                        : styles.roleBadgeTextUser,
                    ]}
                  >
                    {isAdmin ? "ADMIN" : "USER"}
                  </Text>
                </View>
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              disabled={loggingOut}
              onPress={handleLogout}
              style={({ pressed }) => [
                styles.logoutBtn,
                pressed && styles.pressed,
                loggingOut && styles.disabled,
              ]}
            >
              {loggingOut ? (
                <ActivityIndicator size="small" color="#334155" />
              ) : (
                <Text style={styles.logoutText}>Log out</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.content}>
          {!!routeNotice && (
            <View style={styles.alertSlot}>
              <AlertBanner
                variant="warning"
                title="Route Access Notice"
                message={routeNotice}
                onDismiss={onDismissNotice}
              />
            </View>
          )}

          {!!profileSyncError && (
            <View style={styles.alertSlot}>
              <AlertBanner
                variant="info"
                title="Database Sync Pending"
                message={`Authenticated successfully, but Firestore profile sync returned: ${profileSyncError}`}
              />
            </View>
          )}

          <View style={styles.headerBlock}>
            <View style={styles.headerTextCol}>
              <Text style={styles.kicker}>PROTECTED WORKSPACE</Text>
              <Text style={styles.heading}>Welcome, {displayName}</Text>
              <Text style={styles.sub}>
                {activeRoute === "/admin"
                  ? "Manage verified HBPlus team members and role permissions."
                  : "You are signed in with a verified company account and protected session."}
              </Text>
            </View>

            <View style={styles.statusGroup}>
              <View style={styles.statusPill}>
                <View style={styles.dotGreen} />
                <Text style={styles.statusText}>@{ALLOWED_DOMAIN} verified</Text>
              </View>
              <View
                style={[
                  styles.rolePillLarge,
                  isAdmin ? styles.roleBadgeAdmin : styles.roleBadgeUser,
                ]}
              >
                <Text
                  style={[
                    styles.rolePillLargeText,
                    isAdmin
                      ? styles.roleBadgeTextAdmin
                      : styles.roleBadgeTextUser,
                  ]}
                >
                  Role: {isAdmin ? "Admin" : "User"}
                </Text>
              </View>
            </View>
          </View>

          {activeRoute === "/dashboard" ? (
            <View style={[styles.grid, isWide && styles.gridWide]}>
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>Account Identity</Text>
                  {profileSyncing && (
                    <ActivityIndicator size="small" color="#1d4ed8" />
                  )}
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Official Email</Text>
                  <Text style={styles.infoValue}>{email}</Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Display Name</Text>
                  <Text style={styles.infoValue}>{displayName}</Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>User ID</Text>
                  <Text style={styles.infoValueMono} numberOfLines={1}>
                    {user?.uid}
                  </Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Last Sign-In</Text>
                  <Text style={styles.infoValue}>
                    {formatDateTime(profile?.lastLoginAt)}
                  </Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Profile Store</Text>
                  <Text style={styles.infoValue}>
                    {profile?.source === "firestore"
                      ? "Synced in Cloud Firestore"
                      : "Active Auth Session"}
                  </Text>
                </View>
              </View>

              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>Security &amp; Access Control</Text>
                </View>

                <View style={styles.securityItem}>
                  <View style={styles.dotGreen} />
                  <View style={styles.securityBody}>
                    <Text style={styles.securityTitle}>
                      Domain Policy Enforced
                    </Text>
                    <Text style={styles.securityDesc}>
                      Only verified @{ALLOWED_DOMAIN} Google accounts can hold an
                      active session or access Firestore.
                    </Text>
                  </View>
                </View>

                <View style={styles.securityItem}>
                  <View style={styles.dotBlue} />
                  <View style={styles.securityBody}>
                    <Text style={styles.securityTitle}>
                      Protected Route Guard
                    </Text>
                    <Text style={styles.securityDesc}>
                      {Platform.OS === "web"
                        ? "Direct access to /dashboard or /admin without authentication automatically redirects to /login."
                        : "Protected screens are gated by verified Firebase auth state."}
                    </Text>
                  </View>
                </View>

                <View style={styles.securityItem}>
                  <View style={styles.dotBlue} />
                  <View style={styles.securityBody}>
                    <Text style={styles.securityTitle}>
                      Role-Based Access ({isAdmin ? "Admin" : "Standard User"})
                    </Text>
                    <Text style={styles.securityDesc}>
                      {isAdmin
                        ? "You have Admin privileges and can manage team roles in the Team & Roles tab."
                        : "You have standard User access. Admin routes (/admin) and team role changes are restricted."}
                    </Text>
                  </View>
                </View>

                <View style={styles.securityItem}>
                  <View style={styles.dotGreen} />
                  <View style={styles.securityBody}>
                    <Text style={styles.securityTitle}>
                      Token Handling Best Practices
                    </Text>
                    <Text style={styles.securityDesc}>
                      Session persistence is managed natively by Firebase Auth
                      without storing raw OAuth tokens in custom storage.
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.cardTitle}>Team Directory &amp; Roles</Text>
                  <Text style={styles.cardSub}>
                    {teamUsers.length} member{teamUsers.length === 1 ? "" : "s"}{" "}
                    · {adminCount} admin{adminCount === 1 ? "" : "s"}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void loadTeam()}
                  disabled={teamLoading}
                  style={styles.refreshBtn}
                >
                  <Text style={styles.refreshBtnText}>
                    {teamLoading ? "Refreshing..." : "Refresh"}
                  </Text>
                </Pressable>
              </View>

              {!!teamError && (
                <View style={styles.alertSlot}>
                  <AlertBanner variant="error" message={teamError} />
                </View>
              )}

              {teamLoading && teamUsers.length === 0 ? (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="large" color="#1d4ed8" />
                  <Text style={styles.mutedText}>Loading team directory...</Text>
                </View>
              ) : teamUsers.length === 0 ? (
                <View style={styles.centerBox}>
                  <Text style={styles.mutedText}>
                    No user records found in Firestore yet.
                  </Text>
                </View>
              ) : (
                <View style={styles.memberList}>
                  {teamUsers.map((member) => {
                    const memberIsAdmin = member.role === "admin";
                    const isSelf = member.uid === user?.uid;
                    const busy = updatingUid === member.uid;

                    return (
                      <View key={member.uid} style={styles.memberRow}>
                        <View style={styles.memberIdentity}>
                          <View style={styles.avatar}>
                            <Text style={styles.avatarText}>
                              {getInitials(member.displayName)}
                            </Text>
                          </View>
                          <View style={styles.memberText}>
                            <Text style={styles.memberName}>
                              {member.displayName}
                              {isSelf ? " (You)" : ""}
                            </Text>
                            <Text style={styles.memberEmail}>
                              {member.email}
                            </Text>
                            <Text style={styles.memberMeta}>
                              Last active: {formatDateTime(member.lastLoginAt)}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.memberActions}>
                          <View
                            style={[
                              styles.roleBadge,
                              memberIsAdmin
                                ? styles.roleBadgeAdmin
                                : styles.roleBadgeUser,
                            ]}
                          >
                            <Text
                              style={[
                                styles.roleBadgeText,
                                memberIsAdmin
                                  ? styles.roleBadgeTextAdmin
                                  : styles.roleBadgeTextUser,
                              ]}
                            >
                              {memberIsAdmin ? "ADMIN" : "USER"}
                            </Text>
                          </View>

                          <Pressable
                            accessibilityRole="button"
                            disabled={busy || isSelf}
                            onPress={() => void handleToggleRole(member)}
                            style={[
                              styles.roleActionBtn,
                              (busy || isSelf) && styles.disabled,
                            ]}
                          >
                            <Text style={styles.roleActionText}>
                              {busy
                                ? "Saving..."
                                : isSelf
                                  ? "Current Admin"
                                  : memberIsAdmin
                                    ? "Set User"
                                    : "Make Admin"}
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    minHeight: "100%",
    backgroundColor: "#f1f5f9",
  },
  topbar: {
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  topbarInner: {
    width: "100%",
    maxWidth: 1080,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  brandGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  brandMark: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#1d4ed8",
    alignItems: "center",
    justifyContent: "center",
  },
  brandMarkText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  brandTitle: {
    color: "#0f172a",
    fontSize: 17,
    fontWeight: "800",
  },
  navTabs: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#f1f5f9",
    padding: 4,
    borderRadius: 12,
  },
  navTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9,
  },
  navTabActive: {
    backgroundColor: "#ffffff",
    shadowColor: "#0f172a",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  navTabLocked: {
    opacity: 0.7,
  },
  navTabText: {
    color: "#475569",
    fontSize: 13,
    fontWeight: "600",
  },
  navTabTextActive: {
    color: "#0f172a",
    fontWeight: "700",
  },
  navTabTextLocked: {
    color: "#64748b",
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  userPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#dbeafe",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#1d4ed8",
    fontSize: 12,
    fontWeight: "800",
  },
  roleBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  roleBadgeAdmin: {
    backgroundColor: "#ede9fe",
  },
  roleBadgeUser: {
    backgroundColor: "#e2e8f0",
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  roleBadgeTextAdmin: {
    color: "#5b21b6",
  },
  roleBadgeTextUser: {
    color: "#334155",
  },
  logoutBtn: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 14,
    minWidth: 78,
    alignItems: "center",
  },
  logoutText: {
    color: "#1e293b",
    fontSize: 13,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.55,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  content: {
    width: "100%",
    maxWidth: 1080,
    alignSelf: "center",
  },
  alertSlot: {
    marginBottom: 18,
  },
  headerBlock: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 24,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 260,
  },
  kicker: {
    color: "#1d4ed8",
    letterSpacing: 1.8,
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 6,
  },
  heading: {
    color: "#0f172a",
    fontSize: 30,
    fontWeight: "800",
  },
  sub: {
    color: "#64748b",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 6,
  },
  statusGroup: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#ecfdf3",
    borderWidth: 1,
    borderColor: "#abefc6",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  statusText: {
    color: "#027a48",
    fontSize: 12,
    fontWeight: "700",
  },
  rolePillLarge: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  rolePillLargeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  dotGreen: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#12b76a",
    marginTop: 5,
  },
  dotBlue: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#2563eb",
    marginTop: 5,
  },
  grid: {
    gap: 20,
  },
  gridWide: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  card: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#0f172a",
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  cardTitle: {
    color: "#0f172a",
    fontSize: 17,
    fontWeight: "800",
  },
  cardSub: {
    color: "#64748b",
    fontSize: 13,
    marginTop: 2,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    paddingVertical: 10,
  },
  infoLabel: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: "600",
  },
  infoValue: {
    color: "#0f172a",
    fontSize: 14,
    fontWeight: "700",
    textAlign: "right",
    flexShrink: 1,
  },
  infoValueMono: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "600",
    maxWidth: 200,
    textAlign: "right",
  },
  divider: {
    height: 1,
    backgroundColor: "#f1f5f9",
  },
  securityItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 16,
  },
  securityBody: {
    flex: 1,
    gap: 2,
  },
  securityTitle: {
    color: "#0f172a",
    fontSize: 14,
    fontWeight: "700",
  },
  securityDesc: {
    color: "#64748b",
    fontSize: 13,
    lineHeight: 19,
  },
  refreshBtn: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: "#f8fafc",
  },
  refreshBtnText: {
    color: "#1e293b",
    fontSize: 13,
    fontWeight: "700",
  },
  centerBox: {
    paddingVertical: 36,
    alignItems: "center",
    gap: 10,
  },
  mutedText: {
    color: "#64748b",
    fontSize: 14,
  },
  memberList: {
    gap: 12,
  },
  memberRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
  },
  memberIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    minWidth: 220,
  },
  memberText: {
    flex: 1,
    gap: 2,
  },
  memberName: {
    color: "#0f172a",
    fontSize: 14,
    fontWeight: "700",
  },
  memberEmail: {
    color: "#475569",
    fontSize: 13,
  },
  memberMeta: {
    color: "#94a3b8",
    fontSize: 11,
  },
  memberActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  roleActionBtn: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  roleActionText: {
    color: "#0f172a",
    fontSize: 12,
    fontWeight: "700",
  },
});
