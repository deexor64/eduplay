"use client";

import { usePathname, redirect } from "next/navigation";
import { createContext, useEffect, useState } from "react";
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

export function AuthProvider({
  children,
  userType,
}: {
  children: React.ReactNode;
  userType: UserType[];
}) {
  const path = usePathname();
  const [account, setAccount] = useState<Identity | null>();
  const [denied, setDenied] = useState(false);
  const configured =
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const setup = path === "/auth/setup";

  useEffect(() => {
    if (!configured || setup) return;
    let revision = 0;
    const { data } = browserAuth().onAuthStateChange((_, session) => {
      const current = ++revision;
      if (!session) {
        setAccount(null);
        return;
      }
      fetch("/api/session", { headers: { Authorization: `Bearer ${session.access_token}` } })
        .then(async (response) => {
          if (!response.ok) throw new Error();
          const identity = await response.json();
          if (revision === current) {
            setAccount(identity);
            setDenied(false);
          }
        })
        .catch(() => {
          if (revision !== current) return;
          setAccount(null);
          setDenied(true);
        });
    });
    return () => {
      revision++;
      data.subscription.unsubscribe();
    };
  }, [configured, setup, path]);

  if (!configured) return <main className="p-8">Sign-in is unavailable</main>;
  if (setup) return children;
  if (account === undefined) return <CatLoading />;
  if (!account) {
    if (path !== "/auth/signin") redirect("/auth/signin");
    return (
      <>
        {denied && (
          <p role="alert">
            Account unavailable. Contact your administrator or sign in with another account.
          </p>
        )}
        {children}
      </>
    );
  }

  const demo = account.role === "DEMONSTRATOR";
  if (path === "/auth/signin")
    redirect(demo ? "/teacher/templates" : `/${account.userType.toLowerCase()}/activities`);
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
