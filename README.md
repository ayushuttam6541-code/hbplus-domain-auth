# HBPlus Portal — Cross-Platform Google Domain Auth (React Native + Web)

A cross-platform **React Native + React Native for Web** (Expo) application implementing **Google OAuth 2.0** authentication via **Firebase Authentication**, strict **`@hbplus.fit` email-domain restriction**, **protected routes**, **Firestore user storage**, and **role-based access control (Admin / User)** from a single shared codebase.

---

## Features

- **Cross-Platform Single Codebase:** Runs on Web (browser) and Mobile (Android / iOS emulator or device) using React Native and React Native for Web.
- **Google OAuth 2.0 Sign-In:**
  - **Web:** Firebase `GoogleAuthProvider` + `signInWithPopup` with account selection (`prompt: "select_account"`).
  - **Mobile (Android / iOS):** `expo-auth-session` (`useIdTokenAuthRequest`) exchanging the Google ID token for a Firebase credential via `signInWithCredential`.
- **Strict Domain Validation (`@hbplus.fit`):**
  - `example@hbplus.fit` → Access granted, profile synced to Firestore, redirected to `/dashboard`.
  - `example@gmail.com` (or any non-`@hbplus.fit` domain) → Immediately signed out and shown:
    > `"Access restricted. Please login using your official domain email."`
- **Protected Routes & URL Guard:**
  - Unauthenticated users cannot access `/dashboard` or `/admin` (direct URL visits on Web are redirected immediately to `/login`).
  - Authenticated users visiting `/login` are redirected to `/dashboard`.
- **Role-Based Access Control (Admin / User) & Firestore Persistence:**
  - Verified users are stored in Cloud Firestore under `users/{uid}` with `role` (`"admin"` or `"user"`), `email`, `displayName`, `domain`, `createdAt`, and `lastLoginAt`.
  - `/admin` (`Team & Roles`) is accessible only to `admin` users (non-admins are redirected to `/dashboard` with an access notice, and Firestore Security Rules enforce admin-only reads/role updates).
- **Responsive Modern UI & State Management:**
  - Responsive layouts for desktop, tablet, and mobile viewports, loading indicators during OAuth/logout/profile sync, clear alert banners, and clean logout functionality.

---

## Tech Stack

- **Frontend:** React Native (`0.79`), React Native for Web (`0.20`), Expo (`~53`), TypeScript (`strict: true`)
- **Authentication:** Google OAuth 2.0 (`expo-auth-session` + Firebase Auth)
- **Database & Server Enforcement:** Cloud Firestore, Firestore Security Rules, Firebase Cloud Functions v2 (`beforeUserCreated`)

---

## Project Structure

```text
.
├── App.tsx                         # App root wrapping AuthProvider & RootNavigator
├── app.json                        # Expo configuration (web, android, ios)
├── firestore.rules                 # Domain-verified + RBAC Firestore security rules
├── functions/
│   ├── index.js                    # Firebase beforeUserCreated domain blocking function
│   └── package.json
├── src/
│   ├── components/
│   │   ├── AlertBanner.tsx         # Accessible error / warning / info banners
│   │   └── GoogleMark.tsx          # Cross-platform Google "G" mark
│   ├── config/
│   │   ├── auth.ts                 # ALLOWED_DOMAIN ("hbplus.fit") & domain helpers
│   │   └── firebase.ts             # Firebase App, Auth (Web + RN persistence), Firestore
│   ├── context/
│   │   └── AuthContext.tsx         # Auth state, OAuth flow, domain check, logout
│   ├── navigation/
│   │   └── RootNavigator.tsx       # Protected route & RBAC URL guard (/login, /dashboard, /admin)
│   ├── screens/
│   │   ├── LoginScreen.tsx         # Responsive Login page with Google OAuth & error handling
│   │   └── DashboardScreen.tsx     # Protected Dashboard + Admin Team & Roles view
│   ├── services/
│   │   └── userService.ts          # Firestore user sync, team listing, role updates
│   └── types/
│       └── auth.ts                 # UserRole, AppRoute, UserProfile types
└── tests/
    └── authDomain.test.mjs         # Unit tests for domain validation rules
```

---

## Setup Instructions

### 1. Create & Configure Firebase + Google Cloud OAuth

1. Create a project in [Firebase Console](https://console.firebase.google.com/).
2. Register a **Web App** and copy its Firebase config values.
3. Go to **Authentication → Sign-in method** and enable **Google**.
4. Go to **Authentication → Settings → Authorized domains** and make sure `localhost` (and your production web domain, e.g., Netlify/Vercel) is listed.
5. Go to **Firestore Database** and create a database.
6. In [Google Cloud Console](https://console.cloud.google.com/) for the same project:
   - Open **APIs & Services → OAuth consent screen**:
     - Choose **External** user type (if set to *Internal*, Google blocks `@gmail.com` before returning to the app, preventing the app from displaying its custom error message).
     - Add test users while in **Testing** mode, or **Publish** the app to Production so `403: access_denied` is not triggered by Google's testing gate.
   - Open **APIs & Services → Credentials** and create OAuth 2.0 Client IDs for:
     - **Web** (add `http://localhost:8081` and your deployed origin under Authorized JavaScript origins)
     - **Android** (package name `fit.hbplus.portal` + SHA-1 fingerprint)
     - **iOS** (bundle ID `fit.hbplus.portal`)

### 2. Configure Environment Variables

```bash
cp .env.example .env
```

Fill in `.env` with your Firebase and Google OAuth Client IDs. Never commit `.env` or service account keys.

### 3. Install Dependencies & Run

```bash
npm install
npx expo start
```

- **Web:** `npm run web` (or press `w`)
- **Android Emulator:** `npm run android` (or press `a`)
- **iOS Simulator (macOS):** `npm run ios` (or press `i`)

### 4. Deploy Firestore Rules & Server Blocking Function

Deploy Firestore security rules (enforces `@hbplus.fit`, verified email, and Admin-only role updates):

```bash
firebase deploy --only firestore:rules
```

Optional (requires Firebase Auth with Identity Platform / Blaze plan): deploy the server-side `beforeUserCreated` blocking function so unauthorized accounts are rejected before creation:

```bash
cd functions
npm install
cd ..
firebase deploy --only functions:enforceCompanyDomain
```

### 5. Promoting the First Admin User

For security, all newly created user documents default to `role: "user"` (client writes cannot self-assign `"admin"` per `firestore.rules`). To promote your first admin:

1. Sign in once with an `@hbplus.fit` account so `users/{uid}` is created in Firestore.
2. In **Firebase Console → Firestore Database**, open `users/{uid}` and set `role` to `"admin"` (or assign a Firebase Auth custom claim `{ role: "admin" }` via the Firebase Admin SDK).
3. Refresh the app — the **Team & Roles** (`/admin`) tab will unlock, allowing that admin to manage other team members' roles directly from the UI.

---

## Authentication Flow

```mermaid
sequenceDiagram
    participant U as User
    participant App as React Native / Web App
    participant Google as Google OAuth 2.0
    participant Auth as Firebase Auth
    participant DB as Cloud Firestore

    U->>App: Click "Login with Google"
    App->>Google: OAuth Sign-In (prompt: select_account)
    Google-->>App: Authenticated Account / ID Token
    App->>Auth: signInWithPopup (Web) or signInWithCredential (Mobile)
    Auth-->>App: Firebase User (email, emailVerified)
    alt Email does NOT end with @hbplus.fit
        App->>Auth: signOut()
        App-->>U: Show "Access restricted. Please login using your official domain email."
    else Email ends with @hbplus.fit
        App->>DB: Sync users/{uid} & resolve role (admin/user)
        App-->>U: Redirect to protected /dashboard
    end
```

---

## How Domain Restriction Works (Defense in Depth)

1. **Client-Side Validation (`src/config/auth.ts` & `src/context/AuthContext.tsx`):**
   - `isAllowedEmail(email)` trims and lowercases the email, extracts the substring after the last `@`, and checks for an exact match with `"hbplus.fit"`.
   - Subdomains (`user@sub.hbplus.fit`), lookalikes (`user@hbplus.fit.evil.com`), and personal domains (`example@gmail.com`) all return `false`.
   - Disallowed accounts are immediately signed out via `signOut(auth)` and rejected before `user` state is populated, keeping protected screens unreachable.
2. **Server-Side Identity Blocking (`functions/index.js`):**
   - The `beforeUserCreated` Cloud Function independently checks `email.endsWith("@hbplus.fit")` and `emailVerified === true`, throwing `HttpsError("permission-denied", ...)` before a Firebase Auth user record can even be created.
3. **Database Security Rules (`firestore.rules`):**
   - Every Firestore read/write requires `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.token.email.matches('(?i).*@hbplus[.]fit$')`.

---

## Token Handling & Route Security

- **No manual token storage:** Google OAuth access tokens and Firebase ID tokens are never written manually to `localStorage` or `AsyncStorage`. Firebase Auth manages session persistence natively (browser persistence on Web, `AsyncStorage` adapter via `initializeAuth` on Mobile).
- **Protected Routes (`src/navigation/RootNavigator.tsx`):**
  - Renders a guarded loading screen until Firebase Auth finishes resolving session state.
  - Redirects unauthenticated visitors from `/dashboard` or `/admin` straight to `/login` (syncing browser history on Web).
  - Restricts `/admin` strictly to users whose resolved role is `"admin"`.

---

## Verification

Run TypeScript type-checking, unit tests, and production Web export:

```bash
npm run typecheck
npm test
npx expo export --platform web
```
