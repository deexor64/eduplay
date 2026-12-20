"use client";

import { usePathname, redirect } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import type { TeacherRole, UserType } from "@prisma/client";
import CatLoading from "@/components/shared/loading/CatLoading";
import Unauthorized from "@/components/shared/loading/Unauthorized";
import { browserAuth } from "@/lib/supabaseBrowser";

type Identity = {
  userID: string;
  email: string;
  userType: UserType;
  role?: TeacherRole;
  status: "ACTIVE";
};

export const AuthContext = createContext<Partial<Identity>>({});

type SessionState = Identity | "loading" | "signed-out" | "denied" | "unavailable";
export const SessionContext = createContext<SessionState>("loading");

/** Keep one subscription across the sign-in redirect and portal navigation. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (!/^\/(auth|student|teacher)(\/|$)/.test(path)) return children;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return <main className="p-8">Sign-in is unavailable</main>;
  }
  // Recovery must consume the URL fragment before any normal session redirect.
  if (path === "/auth/setup") return children;

  return <SessionProvider>{children}</SessionProvider>;
}

/** Retry the read once on a network or service failure. Never replay a password or retry a denial. */
async function loadIdentity(token: string, signal: AbortSignal): Promise<SessionState> {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 500));
    if (signal.aborted) break;
    try {
      const response = await fetch("/api/session", {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });
      if (response.ok) return await response.json();
      if (response.status === 401 || response.status === 403) return "denied";
      if (response.status < 500) break;
    } catch {
      // A lost network connection may recover on the second read.
    }
  }
  return "unavailable";
}

function SessionProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<SessionState>("loading");

  useEffect(() => {
    let pending: AbortController | undefined;
    let subject: string | undefined;
    let lastToken: string | undefined;
    const { data } = browserAuth().onAuthStateChange((event, session) => {
      // Restoring a saved session can emit SIGNED_IN before INITIAL_SESSION.
      // Only skip that duplicate. Later Auth events must still revalidate.
      if (event === "INITIAL_SESSION" && session && lastToken === session.access_token) return;
      lastToken = session?.access_token;

      // Never let a late response restore the previous pupil on a shared device.
      pending?.abort();
      if (!session) {
        subject = undefined;
        setAccount("signed-out");
        return;
      }
      if (subject !== session.user.id) setAccount("loading");
      subject = session.user.id;

      const controller = new AbortController();
      pending = controller;
      loadIdentity(session.access_token, controller.signal).then((identity) => {
        if (!controller.signal.aborted) setAccount(identity);
      });
    });
    return () => {
      data.subscription.unsubscribe();
      pending?.abort();
    };
  }, []);

  return <SessionContext.Provider value={account}>{children}</SessionContext.Provider>;
}

/** Layouts decide which portal to render. Server operations verify access independently. */
export function AuthGuard({
  children,
  userType,
}: {
  children: React.ReactNode;
  userType: UserType[];
}) {
  const path = usePathname();
  const account = useContext(SessionContext);
  if (path === "/auth/setup") return children;
  if (account === "unavailable") {
    return (
      <main className="mx-auto mt-16 max-w-md rounded-xl bg-white p-6 text-center text-gray-900">
        <p role="alert">We couldn’t verify your session. Please try again.</p>
        <button
          type="button"
          className="mt-4 rounded bg-violet-700 px-4 py-2 text-white"
          onClick={() => window.location.reload()}
        >
          Retry
        </button>
        <button
          type="button"
          className="ml-4 underline"
          onClick={() => browserAuth().signOut({ scope: "local" })}
        >
          Sign out
        </button>
      </main>
    );
  }
  // Keep the sign-in form mounted until its verified success message finishes.
  if (path === "/auth/signin") return children;
  if (account === "loading") return <CatLoading />;
  if (account === "signed-out" || account === "denied") redirect("/auth/signin");

  const demo = account.role === "DEMONSTRATOR";
  if (
    !userType.includes(account.userType) ||
    (demo && !/^\/teacher\/templates(\/[^/]+\/sample)?$/.test(path))
  ) {
    return <Unauthorized />;
  }
  return (
    <AuthContext.Provider key={account.userID} value={account}>
      {children}
    </AuthContext.Provider>
  );
}
