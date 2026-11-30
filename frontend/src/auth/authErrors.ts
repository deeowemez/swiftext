import { FirebaseError } from "@firebase/app";
import { GoogleAuthProvider, signInWithPopup } from "@firebase/auth";
import { auth } from "../lib/firebase";

// Firebase error codes → messages a user can act on.
export const authErrorMessage = (err: unknown): string => {
  if (err instanceof FirebaseError) {
    switch (err.code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
      case "auth/invalid-email":
        return "Invalid email or password.";
      case "auth/email-already-in-use":
        return "An account with this email already exists. Log in instead.";
      case "auth/weak-password":
        return "Choose a stronger password (at least 6 characters).";
      case "auth/too-many-requests":
        return "Too many attempts. Wait a moment and try again.";
      case "auth/popup-closed-by-user":
      case "auth/cancelled-popup-request":
        return "";
      case "auth/network-request-failed":
        return "Can't reach the sign-in service. Check your connection.";
    }
  }
  return "Something went wrong. Please try again.";
};

export const signInWithGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
