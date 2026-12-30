"use client";
import type { User } from "firebase/auth";
import { signOut } from "firebase/auth";
import { getClientAuth } from "@/lib/firebase/client";

export async function startSession(user: User): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const idToken = await user.getIdToken(true);
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string; refresh?: boolean };
    if (!res.ok) throw new Error(data.error ?? "Could not start your session");
    if (data.refresh) continue; // the server just granted a role: get a token that carries it, then ask again
    return;
  }
  throw new Error("Could not start your session");
}

export async function endSession(): Promise<void> {
  await fetch("/api/auth/session", { method: "DELETE" }).catch(() => undefined);
  await signOut(getClientAuth());
}

const messages: Record<string, string> = {
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/user-not-found": "Email or password is incorrect.",
  "auth/email-already-in-use": "An account with this email already exists. Log in instead.",
  "auth/weak-password": "Use a password with at least 8 characters.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/popup-closed-by-user": "Google sign-in was cancelled.",
  "auth/network-request-failed": "Network error. Check your connection and try again.",
};

export function authErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code;
  if (code && messages[code]) return messages[code];
  return err instanceof Error && !code ? err.message : "Something went wrong. Try again.";
}
