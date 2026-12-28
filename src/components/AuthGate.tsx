import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import type { User } from "firebase/auth";
import LoginScreen from "../components/LoginScreen";
import Dashboard from "../components/Dashboard";
import { auth } from "../firestore";
import { ensureCurrentUserProfile } from "../services/userService";
import type { UserProfile } from "../types/dataModels";
import { Button, LoadingState } from "./ui";

export default function AuthGate() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [profileError, setProfileError] = useState<{
    userId: string;
    message: string;
  } | null>(null);
  const [profileRetry, setProfileRetry] = useState(0);
  const userId = user?.uid;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        setUser(nextUser);
        setAuthError("");
        setAuthLoading(false);
      },
      (error) => {
        setUser(null);
        setAuthError(
          error instanceof Error
            ? `Unable to verify your sign-in session: ${error.message}`
            : "Unable to verify your sign-in session.",
        );
        setAuthLoading(false);
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    let active = true;
    if (!userId) return () => {
      active = false;
    };

    void ensureCurrentUserProfile(userId)
      .then((currentProfile) => {
        if (active) setProfile(currentProfile);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setProfileError(
          {
            userId,
            message:
              error instanceof Error
                ? `Your user profile could not be loaded: ${error.message}`
                : "Your user profile could not be loaded.",
          },
        );
      });

    return () => {
      active = false;
    };
  }, [userId, profileRetry]);

  if (authLoading) {
    return <LoadingState label="Checking your sign-in session…" />;
  }

  if (authError) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <p className="rounded-lg bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {authError} Reload the page and try again.
        </p>
      </main>
    );
  }

  if (!user) return <LoginScreen />;

  if (profileError && profileError.userId === userId) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm text-rose-700" role="alert">
            {profileError.message}
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setProfileError(null);
              setProfileRetry((attempt) => attempt + 1);
            }}
          >
            Retry
          </Button>
        </div>
      </main>
    );
  }

  return profile?.id === userId ? (
    <Dashboard user={user} />
  ) : (
    <LoadingState label="Loading your account…" />
  );
}
