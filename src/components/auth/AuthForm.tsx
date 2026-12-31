"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { getClientAuth } from "@/lib/firebase/client";
import { authErrorMessage, startSession } from "@/lib/auth/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/auth/Field";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next: string }) {
  const router = useRouter();
  const { configured } = useAuth();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";

  async function run(action: () => Promise<void>) {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const finish = () => {
    router.push(next);
    router.refresh();
  };

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    const password = String(f.get("password") ?? "");
    const name = String(f.get("name") ?? "").trim();
    void run(async () => {
      const auth = getClientAuth();
      if (isLogin) {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        await startSession(cred.user);
      } else {
        if (!name) throw new Error("Enter your name.");
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(cred.user, { displayName: name });
        await startSession(cred.user);
      }
      finish();
    });
  }

  function google() {
    void run(async () => {
      const cred = await signInWithPopup(getClientAuth(), new GoogleAuthProvider());
      await startSession(cred.user);
      finish();
    });
  }

  function reset() {
    const email = String(new FormData(formRef.current ?? undefined).get("email") ?? "").trim();
    if (!email) return setError("Enter your email above first.");
    void run(async () => {
      const res = await fetch("/api/auth/password-reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data = (await res.json().catch(() => ({}))) as { sent?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not send the reset email.");
      if (data.sent === false) await sendPasswordResetEmail(getClientAuth(), email); // Resend not configured: use Firebase's email
      setInfo("If an account exists for that email, a reset link is on its way.");
    });
  }

  if (!configured) {
    return <p className="rounded-card bg-white p-4 text-sm">Sign-in is not available: Firebase is not configured for this site.</p>;
  }

  return (
    <div className="mx-auto w-full max-w-sm rounded-card bg-white p-5">
      <h1 className="text-lg font-bold">{isLogin ? "Log in" : "Create your account"}</h1>
      <form ref={formRef} onSubmit={onSubmit} className="mt-4 space-y-3">
        {!isLogin && <Field label="Full name" name="name" autoComplete="name" required maxLength={80} />}
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete={isLogin ? "current-password" : "new-password"} required minLength={8} />
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {info && <p role="status" className="text-sm text-success">{info}</p>}
        <Button type="submit" disabled={busy} className="w-full">{isLogin ? "Log in" : "Create account"}</Button>
      </form>
      {isLogin && (
        <button type="button" className="mt-2 text-sm text-brand hover:underline" onClick={reset}>
          Forgot password?
        </button>
      )}
      <div className="my-4 flex items-center gap-2 text-xs text-muted"><hr className="flex-1" />or<hr className="flex-1" /></div>
      <Button type="button" variant="outline" disabled={busy} onClick={google} className="w-full">Continue with Google</Button>
      <p className="mt-4 text-center text-sm text-muted">
        {isLogin ? "New here? " : "Already have an account? "}
        <Link href={`${isLogin ? "/account/register" : "/account/login"}?next=${encodeURIComponent(next)}`} className="font-semibold text-brand hover:underline">
          {isLogin ? "Create an account" : "Log in"}
        </Link>
      </p>
    </div>
  );
}
