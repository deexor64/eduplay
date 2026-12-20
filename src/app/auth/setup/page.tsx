"use client";

import { useEffect, useState } from "react";
import { browserAuth } from "@/lib/supabaseBrowser";

export default function Setup() {
  const [recoveryUser, setRecoveryUser] = useState<string>();
  const [message, setMessage] = useState("Checking your link…");
  useEffect(() => {
    // An old session on a shared device must not be mistaken for this recovery link.
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const recoveryToken = fragment.get("access_token");
    const recovery = fragment.get("type") === "recovery";
    browserAuth()
      .getSession()
      .then(({ data }) => {
        const valid = recovery && !!recoveryToken && data.session?.access_token === recoveryToken;
        setRecoveryUser(valid ? data.session?.user.id : undefined);
        setMessage(valid ? "" : "This link is invalid or expired. Request a new password reset.");
      });
  }, []);
  return (
    <main className="mx-auto mt-20 max-w-sm rounded-xl bg-white p-6 text-gray-900">
      <h1 className="text-xl font-bold">Set your password</h1>
      {recoveryUser && (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const password = String(new FormData(event.currentTarget).get("password"));
            const auth = browserAuth();
            const { data } = await auth.getSession();
            if (data.session?.user.id !== recoveryUser) {
              setRecoveryUser(undefined);
              return setMessage("Session changed. Request a new link.");
            }
            const { error } = await auth.updateUser({ password });
            if (error) return setMessage("Choose a different password or request a new link.");
            window.location.replace("/auth/signin");
          }}
        >
          <label>
            New password (at least 8 characters)
            <input
              name="password"
              className="my-3 w-full border p-2"
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
            />
          </label>
          <button className="rounded bg-green-700 p-2 text-white">Save password</button>
        </form>
      )}
      <p role="status">{message}</p>
      <a href="/auth/signin">Back to sign-in</a>
    </main>
  );
}
