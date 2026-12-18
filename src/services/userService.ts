import type { User } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../config/firebase";
import { ALLOWED_DOMAIN, getEmailDomain } from "../config/auth";
import type { UserProfile, UserRole } from "../types/auth";

const USERS_COLLECTION = "users";

function normalizeRole(rawRole: unknown): UserRole {
  return rawRole === "admin" ? "admin" : "user";
}

function buildFallbackProfile(user: User, claimRole: UserRole): UserProfile {
  const email = (user.email ?? "").trim().toLowerCase();
  const now = new Date().toISOString();
  return {
    uid: user.uid,
    email,
    displayName: user.displayName || email.split("@")[0] || "Team member",
    photoURL: user.photoURL ?? null,
    domain: getEmailDomain(email) ?? ALLOWED_DOMAIN,
    role: claimRole,
    createdAt: user.metadata.creationTime ?? now,
    lastLoginAt: user.metadata.lastSignInTime ?? now,
    source: "session",
  };
}

/**
 * Resolves the user's role from Firebase custom claims (if set via Admin SDK)
 * and syncs their profile document in Firestore.
 */
export async function syncUserProfile(user: User): Promise<{
  profile: UserProfile;
  syncError: string | null;
}> {
  let claimRole: UserRole = "user";
  try {
    const tokenResult = await user.getIdTokenResult();
    if (tokenResult.claims.role === "admin") {
      claimRole = "admin";
    }
  } catch {
    // Non-fatal: fall back to Firestore role.
  }

  const email = (user.email ?? "").trim().toLowerCase();
  const displayName = user.displayName || email.split("@")[0] || "Team member";
  const now = new Date().toISOString();
  const userRef = doc(db, USERS_COLLECTION, user.uid);

  try {
    const snapshot = await getDoc(userRef);

    if (!snapshot.exists()) {
      const createdProfile: Omit<UserProfile, "source"> = {
        uid: user.uid,
        email,
        displayName,
        photoURL: user.photoURL ?? null,
        domain: getEmailDomain(email) ?? ALLOWED_DOMAIN,
        role: claimRole,
        createdAt: now,
        lastLoginAt: now,
      };
      await setDoc(userRef, createdProfile);
      return {
        profile: { ...createdProfile, source: "firestore" },
        syncError: null,
      };
    }

    const existing = snapshot.data();
    const resolvedRole: UserRole =
      claimRole === "admin" ? "admin" : normalizeRole(existing.role);

    await updateDoc(userRef, {
      displayName,
      photoURL: user.photoURL ?? null,
      lastLoginAt: now,
    });

    return {
      profile: {
        uid: user.uid,
        email,
        displayName,
        photoURL: user.photoURL ?? null,
        domain:
          typeof existing.domain === "string"
            ? existing.domain
            : getEmailDomain(email) ?? ALLOWED_DOMAIN,
        role: resolvedRole,
        createdAt:
          typeof existing.createdAt === "string" ? existing.createdAt : now,
        lastLoginAt: now,
        source: "firestore",
      },
      syncError: null,
    };
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to sync user profile with Firestore.";
    return {
      profile: buildFallbackProfile(user, claimRole),
      syncError: message,
    };
  }
}

/**
 * Fetches all verified domain users from Firestore (Admin role required by security rules).
 */
export async function listTeamUsers(): Promise<UserProfile[]> {
  const usersQuery = query(
    collection(db, USERS_COLLECTION),
    orderBy("lastLoginAt", "desc")
  );
  const snapshot = await getDocs(usersQuery);
  return snapshot.docs.map((item) => {
    const data = item.data();
    const email = typeof data.email === "string" ? data.email : "";
    return {
      uid: typeof data.uid === "string" ? data.uid : item.id,
      email,
      displayName:
        typeof data.displayName === "string"
          ? data.displayName
          : email.split("@")[0] || "Team member",
      photoURL: typeof data.photoURL === "string" ? data.photoURL : null,
      domain:
        typeof data.domain === "string"
          ? data.domain
          : getEmailDomain(email) ?? ALLOWED_DOMAIN,
      role: normalizeRole(data.role),
      createdAt:
        typeof data.createdAt === "string"
          ? data.createdAt
          : new Date().toISOString(),
      lastLoginAt:
        typeof data.lastLoginAt === "string"
          ? data.lastLoginAt
          : new Date().toISOString(),
      source: "firestore",
    };
  });
}

/**
 * Updates another user's role in Firestore (enforced by Firestore security rules for Admins).
 */
export async function updateUserRole(
  targetUid: string,
  nextRole: UserRole
): Promise<void> {
  await updateDoc(doc(db, USERS_COLLECTION, targetUid), { role: nextRole });
}
