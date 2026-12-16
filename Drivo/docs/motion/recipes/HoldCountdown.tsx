"use client";
// components/booking/HoldCountdown.tsx : the 15-minute payment hold.
// The server owns the clock: pass expiresAt (ISO) and serverNow (ISO) from the API so a wrong device clock cannot lie.
import { useEffect, useState } from "react";

type Level = "ok" | "warn" | "urgent" | "expired";
const levelOf = (s: number): Level => (s <= 0 ? "expired" : s <= 60 ? "urgent" : s <= 300 ? "warn" : "ok");
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const SPOKEN: Record<Level, string> = { ok: "", warn: "5 minutes left to pay", urgent: "1 minute left to pay", expired: "Hold expired" };

export function HoldCountdown({ expiresAt, serverNow, totalSeconds = 900, onExpire }: {
  expiresAt: string; serverNow: string; totalSeconds?: number; onExpire?: () => void;
}) {
  const [left, setLeft] = useState<number | null>(null); // null on the server and first render: no hydration mismatch

  useEffect(() => {
    const skew = new Date(serverNow).getTime() - Date.now();
    const end = new Date(expiresAt).getTime();
    let fired = false;
    const tick = () => {
      const s = Math.max(0, Math.ceil((end - (Date.now() + skew)) / 1000));
      setLeft(s);
      if (s === 0 && !fired) { fired = true; onExpire?.(); }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt, serverNow, onExpire]);

  const level = left === null ? "ok" : levelOf(left);
  const progress = left === null ? 1 : Math.min(1, left / totalSeconds);
  return (
    <div className="hold" data-level={level}>
      <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
        <circle className="hold__track" cx="22" cy="22" r="18" />
        <circle className="hold__ring" cx="22" cy="22" r="18" pathLength={1} style={{ strokeDashoffset: 1 - progress }} />
      </svg>
      <span className="hold__time" aria-hidden="true">{left === null ? "--:--" : mmss(left)}</span>
      {/* Announce only at 5 min, 1 min and 0. Never every second. */}
      <span className="sr-only" role="status">{left === null ? "" : SPOKEN[level]}</span>
    </div>
  );
}
