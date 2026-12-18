export type UserRole = "admin" | "user";

export type AppRoute = "/login" | "/dashboard" | "/admin";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  domain: string;
  role: UserRole;
  createdAt: string;
  lastLoginAt: string;
  source: "firestore" | "session";
}
