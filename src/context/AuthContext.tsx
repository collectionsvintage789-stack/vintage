import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  emailToInviteId,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import { UserAccount, UserRole } from '../types';

interface AuthContextValue {
  firebaseUser: User | null;
  userAccount: UserAccount | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: (selectedRole?: UserRole) => Promise<UserAccount | null>;
  signOut: () => Promise<void>;
  updateOwnProfile: (data: {
    displayName: string;
    phone: string;
    deliveryLocation: string;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function checkActiveAttendantInvite(
  email: string
): Promise<{ invited: boolean; inviteName?: string }> {
  if (!email) return { invited: false };
  try {
    const inviteRef = doc(db, 'attendant_invites', emailToInviteId(email));
    const inviteSnap = await getDoc(inviteRef);
    if (inviteSnap.exists() && inviteSnap.data()?.active === true) {
      return {
        invited: true,
        inviteName: inviteSnap.data()?.name as string | undefined,
      };
    }
  } catch {
    // No active invite or read denied -> treat as regular client
  }
  return { invited: false };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserAccount(null);
        setAuthReady(true);
        return;
      }

      try {
        const ref = doc(db, 'users', user.uid);
        const snap = await getDoc(ref);
        const email = user.email || '';
        const isAdminUser = email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
        const inviteInfo = isAdminUser
          ? { invited: false }
          : await checkActiveAttendantInvite(email);

        if (!snap.exists()) {
          const payload = {
            uid: user.uid,
            email,
            displayName: (
              user.displayName ||
              inviteInfo.inviteName ||
              email.split('@')[0] ||
              'Customer'
            ).slice(0, 120),
            ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 500) } : {}),
            role: isAdminUser ? 'admin' : inviteInfo.invited ? 'attendant' : 'client',
            requestedRole: isAdminUser
              ? 'admin'
              : inviteInfo.invited
                ? 'attendant'
                : 'client',
            status: 'active',
            attendantApproved: isAdminUser || inviteInfo.invited,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(ref, payload);
        } else if (isAdminUser && snap.data().role !== 'admin') {
          await updateDoc(ref, {
            role: 'admin',
            attendantApproved: true,
            status: 'active',
            updatedAt: serverTimestamp(),
          });
        } else if (!isAdminUser && inviteInfo.invited && snap.data().role === 'client') {
          await updateDoc(ref, {
            role: 'attendant',
            attendantApproved: true,
            requestedRole: 'attendant',
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setAuthError(msg);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    const ref = doc(db, 'users', uid);

    const unsubscribeDoc = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          setUserAccount(snap.data() as UserAccount);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }
    );

    return () => unsubscribeDoc();
  }, [authReady, firebaseUser?.uid]);

  const signInWithGoogle = async (
    selectedRole: UserRole = 'client'
  ): Promise<UserAccount | null> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const rawEmail = user.email || '';
      const email = rawEmail.toLowerCase();
      const isAdminUser = email === ADMIN_EMAIL.toLowerCase();
      const inviteInfo = isAdminUser
        ? { invited: false }
        : await checkActiveAttendantInvite(rawEmail);

      const ref = doc(db, 'users', user.uid);
      let existingSnap;
      try {
        existingSnap = await getDoc(ref);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      }

      if (!existingSnap.exists()) {
        const newAccount = {
          uid: user.uid,
          email: rawEmail,
          displayName: (
            user.displayName ||
            inviteInfo.inviteName ||
            email.split('@')[0] ||
            'Customer'
          ).slice(0, 120),
          ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 500) } : {}),
          role: isAdminUser ? 'admin' : inviteInfo.invited ? 'attendant' : 'client',
          requestedRole: isAdminUser
            ? 'admin'
            : inviteInfo.invited
              ? 'attendant'
              : selectedRole,
          status: 'active',
          attendantApproved: isAdminUser || inviteInfo.invited,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        try {
          await setDoc(ref, newAccount);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }
        const saved = await getDoc(ref);
        const acct = saved.data() as UserAccount;
        setUserAccount(acct);
        return acct;
      }

      const currentData = existingSnap.data() as UserAccount;

      if (currentData.status === 'suspended') {
        await firebaseSignOut(auth);
        setAuthError(
          'Your account has been suspended by the shop owner. Please contact Seasons Vintage for assistance.'
        );
        return null;
      }

      if (isAdminUser && currentData.role !== 'admin') {
        try {
          await updateDoc(ref, {
            role: 'admin',
            attendantApproved: true,
            status: 'active',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      } else if (!isAdminUser && inviteInfo.invited && currentData.role === 'client') {
        try {
          await updateDoc(ref, {
            role: 'attendant',
            attendantApproved: true,
            requestedRole: 'attendant',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      }

      const refreshed = await getDoc(ref);
      const finalAcct = refreshed.data() as UserAccount;
      setUserAccount(finalAcct);
      return finalAcct;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup was blocked by your browser. Please allow popups and try again.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Failed to sign in with Google.');
      }
      return null;
    } finally {
      setAuthLoading(false);
    }
  };

  const signOut = async () => {
    setAuthError(null);
    await firebaseSignOut(auth);
    setUserAccount(null);
  };

  const updateOwnProfile = async (data: {
    displayName: string;
    phone: string;
    deliveryLocation: string;
  }) => {
    if (!firebaseUser?.uid) return;
    const path = `users/${firebaseUser.uid}`;
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        displayName: data.displayName.trim().slice(0, 120) || 'Customer',
        phone: data.phone.trim().slice(0, 40),
        deliveryLocation: data.deliveryLocation.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userAccount,
        authReady,
        authLoading,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        signOut,
        updateOwnProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
