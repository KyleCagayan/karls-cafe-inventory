import { useState } from "react";
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { auth } from "../firestore";
import { Button, TextInput } from "./ui";

const passwordResetMessage =
  "If an account exists for that email, a password reset link has been sent.";

function isAuthErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    const normalizedEmail = email.trim();
    setError("");
    setMessage("");
    if (!normalizedEmail) {
      setError("Enter your email address to reset your password.");
      return;
    }

    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, normalizedEmail);
      setMessage(passwordResetMessage);
    } catch (resetError: unknown) {
      if (isAuthErrorCode(resetError, "auth/user-not-found")) {
        setMessage(passwordResetMessage);
      } else {
        setError(
          resetError instanceof Error
            ? resetError.message
            : "Unable to send a password reset email.",
        );
      }
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-sm font-bold text-white shadow-sm">
            KC
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">
            Welcome to Karl's Cafe
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Sign in to manage your inventory.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <form onSubmit={handleLogin} className="space-y-5">
            <label className="block space-y-2 text-sm font-medium text-slate-700">
              Email address
              <TextInput
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>

            <label className="block space-y-2 text-sm font-medium text-slate-700">
              Password
              <TextInput
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>

            <Button
              type="submit"
              disabled={loading || resetLoading}
              className="w-full"
            >
              {loading ? "Signing in…" : "Sign in"}
            </Button>

            <div className="text-right">
              <button
                type="button"
                disabled={loading || resetLoading}
                onClick={() => void handlePasswordReset()}
                className="text-sm font-medium text-emerald-800 underline-offset-4 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
              >
                {resetLoading ? "Sending reset link…" : "Forgot password?"}
              </button>
            </div>

            {error && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">
                {message}
              </p>
            )}
          </form>
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">
          Karl's Cafe inventory workspace
        </p>
      </div>
    </div>
  );
}