// lib/prahari/verify-state.ts : the Prahari answer is checked against live data.
// The animation reads THIS state. It never runs a fake timeline: no state, no animation.
export type ClaimStatus = "pending" | "verified" | "mismatch" | "unverifiable";
export type Claim = { id: string; text: string; status: ClaimStatus; liveValue?: string };
export type Verdict = "verified" | "partial" | "flagged" | "unverified";

export type VerifyState =
  | { phase: "idle" }
  | { phase: "generating" }
  | { phase: "generated"; answer: string }
  | { phase: "verifying"; answer: string; claims: Claim[] }
  | { phase: "done"; answer: string; claims: Claim[]; verdict: Verdict }
  | { phase: "error"; reason: string };

export type VerifyEvent =
  | { type: "ask" }
  | { type: "answer"; answer: string }
  | { type: "claims"; claims: Claim[] }
  | { type: "claimResult"; id: string; status: Exclude<ClaimStatus, "pending">; liveValue?: string }
  | { type: "failed"; reason: string }
  | { type: "reset" };

export function verdictOf(claims: Claim[]): Verdict {
  if (claims.some((c) => c.status === "mismatch")) return "flagged";
  const verified = claims.filter((c) => c.status === "verified").length;
  if (verified === 0) return "unverified";
  return verified === claims.length ? "verified" : "partial";
}

export function verifyReducer(state: VerifyState, ev: VerifyEvent): VerifyState {
  switch (ev.type) {
    case "ask": return { phase: "generating" };
    case "answer": return { phase: "generated", answer: ev.answer };
    case "claims":
      return state.phase === "generated" ? { phase: "verifying", answer: state.answer, claims: ev.claims } : state;
    case "claimResult": {
      if (state.phase !== "verifying") return state;
      const claims = state.claims.map((c) => (c.id === ev.id ? { ...c, status: ev.status, liveValue: ev.liveValue } : c));
      return claims.every((c) => c.status !== "pending")
        ? { phase: "done", answer: state.answer, claims, verdict: verdictOf(claims) }
        : { ...state, claims };
    }
    case "failed": return { phase: "error", reason: ev.reason };
    case "reset": return { phase: "idle" };
  }
}
