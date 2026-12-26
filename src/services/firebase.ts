// Firebase auth with SQLite persistence, EU Firestore sync, and account deletion.

import { getApp, getApps, initializeApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import {
  EmailAuthProvider,
  User,
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  initializeAuth,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import * as SQLite from 'expo-sqlite';
import {
  CalendarDuration,
  Cycle,
  DEFAULT_USER_SETTINGS,
  REMINDER_LEAD_DAYS_OPTIONS,
  ReminderLeadDays,
  Subscription,
  SubscriptionCategory,
  UserSettings,
  normalizeAnchorDay,
  normalizeCalendarDuration,
  normalizeCategory,
  normalizeHHMM,
  normalizeReminderLeadDays,
  normalizeUserSettings,
} from '../types/subscription';

export {
  DEFAULT_USER_SETTINGS,
  REMINDER_LEAD_DAYS_OPTIONS,
  normalizeAnchorDay,
  normalizeCalendarDuration,
  normalizeCategory,
  normalizeHHMM,
  normalizeReminderLeadDays,
  normalizeUserSettings,
};
export type {
  CalendarDuration,
  Cycle,
  ReminderLeadDays,
  Subscription,
  SubscriptionCategory,
  UserSettings,
};

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

// Reuse the existing Firebase app across fast refreshes
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Store Firebase auth tokens in SQLite so users stay signed in after restarting the app
const authDb = SQLite.openDatabaseSync('alleabo_auth.db');
authDb.execSync(`
  CREATE TABLE IF NOT EXISTS kv_store (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
`);

const sqlitePersistenceStorage = {
  async getItem(key: string): Promise<string | null> {
    const row = authDb.getFirstSync<{ value: string }>(
      'SELECT value FROM kv_store WHERE key = ?;',
      [key]
    );
    return row ? row.value : null;
  },
  async setItem(key: string, value: string): Promise<void> {
    authDb.runSync(
      'INSERT OR REPLACE INTO kv_store (key, value) VALUES (?, ?);',
      [key, value]
    );
  },
  async removeItem(key: string): Promise<void> {
    authDb.runSync('DELETE FROM kv_store WHERE key = ?;', [key]);
  },
};

// Use React Native persistence when available and fall back to getAuth if already initialized
function createAuthInstance() {
  const getRNPersistence = (firebaseAuth as Record<string, unknown>)
    .getReactNativePersistence as
    | ((storage: typeof sqlitePersistenceStorage) => firebaseAuth.Persistence)
    | undefined;

  if (typeof getRNPersistence === 'function') {
    try {
      return initializeAuth(app, {
        persistence: getRNPersistence(sqlitePersistenceStorage),
      });
    } catch {
      return getAuth(app);
    }
  }
  return getAuth(app);
}

export const auth = createAuthInstance();
export const firestore = getFirestore(app);

export async function registerUser(email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await setDoc(doc(firestore, 'users', cred.user.uid), {
    email: cred.user.email,
    gdprConsentVersion: '1.0',
    gdprConsentAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    settings: DEFAULT_USER_SETTINGS,
  });
  return cred.user;
}

export async function loginUser(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function resetPassword(email: string) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logoutUser() {
  await signOut(auth);
}

export async function fetchUserSettings(userId: string): Promise<UserSettings | null> {
  const snap = await getDoc(doc(firestore, 'users', userId));
  if (!snap.exists()) return null;
  const data = snap.data();
  if (!data?.settings) return null;
  return normalizeUserSettings(data.settings);
}

export async function saveUserSettings(userId: string, settings: UserSettings): Promise<void> {
  await setDoc(
    doc(firestore, 'users', userId),
    {
      settings,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function upsertCloudSubscription(sub: Subscription) {
  const user = auth.currentUser;
  if (!user) return;
  await setDoc(doc(firestore, 'users', user.uid, 'subscriptions', sub.id), {
    id: sub.id,
    name: sub.name,
    price: sub.price,
    cycle: sub.cycle,
    category: sub.category,
    nextBillingDate: sub.nextBillingDate,
    renewalDate: sub.renewalDate,
    billingAnchorDay: sub.billingAnchorDay,
    renewalAnchorDay: sub.renewalAnchorDay,
    minTermMonths: sub.minTermMonths,
    noticeDays: sub.noticeDays,
    trackCancellation: sub.trackCancellation,
    isTrial: sub.isTrial,
    trialEndDate: sub.trialEndDate,
    cancelUrl: sub.cancelUrl,
    notes: sub.notes,
    contractEndDate: sub.contractEndDate,
    archived: sub.archived,
    notificationsEnabled: sub.notificationsEnabled,
    reminderLeadDays: sub.reminderLeadDays,
    customReminderDate: sub.customReminderDate,
    reminderTime: sub.reminderTime,
    chargeReminderEnabled: sub.chargeReminderEnabled,
    calendarTime: sub.calendarTime,
    calendarDuration: sub.calendarDuration,
    canceled: sub.canceled,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCloudSubscription(subId: string) {
  const user = auth.currentUser;
  if (!user) return;
  await deleteDoc(doc(firestore, 'users', user.uid, 'subscriptions', subId));
}

export async function fetchCloudSubscriptions(userId: string): Promise<Subscription[]> {
  const snap = await getDocs(collection(firestore, 'users', userId, 'subscriptions'));
  return snap.docs.map((docSnap) => {
    const data = docSnap.data();
    const renewalDate = String(data.renewalDate ?? '');
    const nextBillingDate = String(data.nextBillingDate ?? renewalDate);
    const isTrial = Number(data.isTrial ?? 0);
    const defaultLead = isTrial === 1 ? 3 : 7;
    return {
      id: docSnap.id,
      userId,
      name: String(data.name ?? ''),
      price: Number(data.price ?? 0),
      cycle: (data.cycle as Cycle) ?? 'monthly',
      category: normalizeCategory(data.category),
      nextBillingDate,
      renewalDate,
      billingAnchorDay: normalizeAnchorDay(data.billingAnchorDay, nextBillingDate),
      renewalAnchorDay: normalizeAnchorDay(data.renewalAnchorDay, renewalDate),
      minTermMonths:
        data.minTermMonths === null || data.minTermMonths === undefined
          ? null
          : Number(data.minTermMonths),
      noticeDays: Number(data.noticeDays ?? 0),
      trackCancellation:
        data.trackCancellation === undefined ? 1 : Number(data.trackCancellation),
      isTrial,
      trialEndDate: data.trialEndDate ? String(data.trialEndDate) : null,
      cancelUrl: data.cancelUrl ? String(data.cancelUrl) : null,
      notes: data.notes ? String(data.notes) : null,
      contractEndDate: data.contractEndDate ? String(data.contractEndDate) : null,
      archived: Number(data.archived ?? 0),
      notificationsEnabled:
        data.notificationsEnabled === undefined ? 1 : Number(data.notificationsEnabled),
      reminderLeadDays: normalizeReminderLeadDays(data.reminderLeadDays, defaultLead),
      customReminderDate: data.customReminderDate ? String(data.customReminderDate) : null,
      reminderTime: normalizeHHMM(data.reminderTime, DEFAULT_USER_SETTINGS.defaultReminderTime),
      chargeReminderEnabled: Number(data.chargeReminderEnabled ?? 0),
      calendarTime: normalizeHHMM(data.calendarTime, DEFAULT_USER_SETTINGS.defaultCalendarTime),
      calendarDuration: normalizeCalendarDuration(data.calendarDuration),
      canceled: Number(data.canceled ?? 0),
      notificationId: null,
      chargeNotificationId: null,
      calendarEventId: null,
    };
  });
}

export async function reauthenticateUser(user: User, currentPassword: string): Promise<void> {
  if (!user.email) throw new Error('Account has no email address.');

  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
}

export async function deleteCloudUserData(userId: string): Promise<void> {
  const subSnap = await getDocs(collection(firestore, 'users', userId, 'subscriptions'));
  await Promise.all(subSnap.docs.map((docSnap) => deleteDoc(docSnap.ref)));
  await deleteDoc(doc(firestore, 'users', userId));
}

export async function deleteAuthUser(user: User): Promise<void> {
  await deleteUser(user);
}

// Re-authenticate first as required by Firebase, then wipe all Firestore docs before deleting the user
export async function deleteAccountCompletely(user: User, currentPassword: string) {
  await reauthenticateUser(user, currentPassword);
  await deleteCloudUserData(user.uid);
  await deleteAuthUser(user);
}
