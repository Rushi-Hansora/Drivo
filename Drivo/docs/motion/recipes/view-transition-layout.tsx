// app/(app)/layout.tsx (excerpt) : route transitions with React <ViewTransition> (Next.js App Router).
// Needs the React and Next versions that ship <ViewTransition>. Where the browser has no View Transitions API it just changes instantly.
import { ViewTransition, type ReactNode } from "react";
import Link from "next/link";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      {/* The header keeps its own name so it stays put while the page changes under it. */}
      <ViewTransition name="app-header" default="none"><header className="app-header">...</header></ViewTransition>
      <ViewTransition
        default="none"
        enter={{ "nav-forward": "vt-forward-in", "nav-back": "vt-back-in", default: "vt-fade-in" }}
        exit={{ "nav-forward": "vt-forward-out", "nav-back": "vt-back-out", default: "vt-fade-out" }}
      >
        <main id="main">{children}</main>
      </ViewTransition>
    </>
  );
}

// Steps of a flow (booking, owner onboarding) tell the router which way they go:
export const NextStep = ({ href }: { href: string }) => (
  <Link href={href} transitionTypes={["nav-forward"]}>Continue</Link>
);
export const PrevStep = ({ href }: { href: string }) => (
  <Link href={href} transitionTypes={["nav-back"]}>Back</Link>
);
