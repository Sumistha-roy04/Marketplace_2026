// Tells visitors when the backend is asleep or down, instead of failing silently.
// The API runs on Render's free plan, which sleeps when idle and needs up to a
// minute to wake up on the first request.
import { useEffect, useState } from "react";
import { SERVER_BASE_URL } from "../services/api.js";

const SLOW_AFTER_MS = 3000; // show "waking up" if /health takes longer than this
const GIVE_UP_AFTER_MS = 75000; // Render cold starts can take ~60s
const RETRY_EVERY_MS = 5000;

function ServerStatusBanner() {
  // "ok" | "waking" | "down"
  const [status, setStatus] = useState("ok");

  useEffect(() => {
    let cancelled = false;
    const startedAt = Date.now();
    const slowTimer = setTimeout(() => {
      if (!cancelled) setStatus((s) => (s === "ok" ? "waking" : s));
    }, SLOW_AFTER_MS);

    const check = async () => {
      while (!cancelled) {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 15000);
          const res = await fetch(`${SERVER_BASE_URL}/health`, { signal: controller.signal });
          clearTimeout(timeout);
          if (res.ok) {
            if (!cancelled) setStatus("ok");
            return;
          }
        } catch {
          // network error or timeout: try again below
        }
        if (Date.now() - startedAt > GIVE_UP_AFTER_MS) {
          if (!cancelled) setStatus("down");
          return;
        }
        await new Promise((r) => setTimeout(r, RETRY_EVERY_MS));
      }
    };

    check().finally(() => clearTimeout(slowTimer));
    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
    };
  }, []);

  if (status === "ok") return null;

  const waking = status === "waking";
  return (
    <div
      role="status"
      className={`px-4 py-2 text-center text-sm font-medium ${
        waking ? "bg-amber-100 text-amber-900" : "bg-red-100 text-red-900"
      }`}
    >
      {waking
        ? "Waking up the server (free hosting, this can take up to a minute). Sample listings are shown meanwhile."
        : "The server is offline right now. You can browse sample listings, but login, posting ads and checkout won't work."}
    </div>
  );
}

export default ServerStatusBanner;
