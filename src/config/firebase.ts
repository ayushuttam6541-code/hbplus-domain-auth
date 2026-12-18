import { Platform } from "react-native";
import { initializeApp, getApp, getApps } from "firebase/app";
import * as firebaseAuth from "firebase/auth";
import type { Auth, Persistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

type ReactNativePersistenceFactory = (
  storage: typeof AsyncStorage
) => Persistence;

function createAuth(): Auth {
  if (Platform.OS === "web") {
    return firebaseAuth.getAuth(app);
  }

  // @firebase/auth resolves its React Native bundle via Metro's react-native condition.
  const rnPersistenceFactory = (
    firebaseAuth as typeof firebaseAuth & {
      getReactNativePersistence?: ReactNativePersistenceFactory;
    }
  ).getReactNativePersistence;

  if (typeof rnPersistenceFactory === "function") {
    try {
      return firebaseAuth.initializeAuth(app, {
        persistence: rnPersistenceFactory(AsyncStorage),
      });
    } catch (error: unknown) {
      // Fast Refresh can re-run module evaluation after Auth is already initialized.
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String((error as { code?: unknown }).code)
          : "";
      if (code === "auth/already-initialized") {
        return firebaseAuth.getAuth(app);
      }
      throw error;
    }
  }

  return firebaseAuth.getAuth(app);
}

export const auth = createAuth();
export const db = getFirestore(app);
