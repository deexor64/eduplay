import { useEffect, useState } from "react";
import { accessToken } from "@/lib/supabaseBrowser";

/** Only the latest request may publish a result, including after a retry. */
export default function usePortalData<T>(url: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ url: string; attempt: number; data?: T }>();

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const token = await accessToken();
      const response = await fetch(url, {
        headers: { Authorization: "Bearer " + token },
        signal: controller.signal,
      });
      if (!response.ok) throw Error();
      const { status, data } = await response.json();
      if (!status || !data) throw Error();
      if (!controller.signal.aborted) setResult({ url, attempt, data });
    }
    load().catch(() => {
      if (!controller.signal.aborted) setResult({ url, attempt });
    });
    return () => controller.abort();
  }, [url, attempt]);

  const current = result?.url === url && result.attempt === attempt ? result : undefined;
  return {
    data: current?.data,
    failed: !!current && !current.data,
    retry: () => setAttempt((value) => value + 1),
  };
}
