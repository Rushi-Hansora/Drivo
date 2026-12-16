'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { HoldCountdown } from '@/components/booking/HoldCountdown';
import { Odometer } from '@/components/landing/Odometer';
import { ActionButton } from '@/components/ui/ActionButton';
import { Collapsible } from '@/components/ui/Collapsible';
import { Price } from '@/components/ui/Price';
import { getSavedMotionPref, type MotionPref, saveMotionPref } from '@/lib/motion/motion-pref';
import { dur } from '@/lib/motion/tokens';
import { useTabIndicator } from '@/lib/motion/use-tab-indicator';
import { cn } from '@/lib/utils';

type Speed = 1 | 0.5 | 0.25;

const TABS = [
  { id: 'overview', label: 'Overview', detail: 'Vehicle specs, fuel policy, and city pickup.' },
  { id: 'documents', label: 'Documents', detail: 'RC book, insurance, and admin audit timestamp.' },
  { id: 'reviews', label: 'Reviews', detail: 'Verified post-trip ratings from recent bookings.' },
] as const;

export function MotionLabClient() {
  const [speed, setSpeed] = useState<Speed>(1);
  const [pref, setPref] = useState<MotionPref>('system');
  const [replaySeed, setReplaySeed] = useState(0);

  // Recipe demo states
  const [actionShouldFail, setActionShouldFail] = useState(false);
  const [holdOffsetSec, setHoldOffsetSec] = useState(840);
  const [holdBaseMs, setHoldBaseMs] = useState(() => Date.now());
  const [priceValue, setPriceValue] = useState(4299);
  const [collapsibleOpen, setCollapsibleOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]['id']>('overview');
  const [odoTarget, setOdoTarget] = useState(1284);
  const [carRolledIn, setCarRolledIn] = useState(true);

  const tabsRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const replayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useTabIndicator(tabsRef, activeTab);

  useEffect(() => {
    setPref(getSavedMotionPref());
    return () => {
      if (replayTimerRef.current) {
        clearTimeout(replayTimerRef.current);
      }
    };
  }, []);

  function handleSelectPref(next: MotionPref) {
    setPref(next);
    saveMotionPref(next);
  }

  function handleTriggerHold(seconds: number) {
    setHoldBaseMs(Date.now());
    setHoldOffsetSec(seconds);
  }

  function handleReplayAll() {
    if (replayTimerRef.current) {
      clearTimeout(replayTimerRef.current);
    }
    setReplaySeed((k) => k + 1);
    setCarRolledIn(false);
    replayTimerRef.current = setTimeout(() => {
      setCarRolledIn(true);
      replayTimerRef.current = null;
    }, 60);
    setOdoTarget((prev) => (prev === 1284 ? 4250 : 1284));
  }

  const speedTokens = {
    '--dur-instant': `${Math.round(dur.instant / speed)}ms`,
    '--dur-fast': `${Math.round(dur.fast / speed)}ms`,
    '--dur-base': `${Math.round(dur.base / speed)}ms`,
    '--dur-moderate': `${Math.round(dur.moderate / speed)}ms`,
    '--dur-slow': `${Math.round(dur.slow / speed)}ms`,
    '--dur-expressive': `${Math.round(dur.expressive / speed)}ms`,
    '--dur-pop': `${Math.round(420 / speed)}ms`,
    '--dur-car-roll': `${Math.round(1100 / speed)}ms`,
    '--dur-hold-tick': `${Math.round(1000 / speed)}ms`,
  } as CSSProperties;

  const expiresAtIso = new Date(holdBaseMs + holdOffsetSec * 1000).toISOString();
  const serverNowIso = new Date(holdBaseMs).toISOString();
  const selectedTabObj = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  return (
    <main
      id="main-content"
      style={speedTokens}
      className="min-h-screen bg-[#F8FAFC] px-4 py-10 text-[#101D35] sm:px-6"
    >
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div>
            <span className="inline-block rounded-full bg-[#E6FAF8] px-3 py-1 text-xs font-bold text-[#007A74]">
              Development workbench (MOTION_LAB=1)
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Drivo Motion Lab
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">
              Inspect productive UI primitives, slowed timing curves, and reduced-motion behavior.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              {([1, 0.5, 0.25] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  aria-pressed={speed === s}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs font-bold transition-colors',
                    speed === s ? 'bg-[#101D35] text-white' : 'text-[#64748B] hover:text-[#101D35]',
                  )}
                >
                  {s}x
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              {(['system', 'reduced', 'full'] as const).map((mPref) => (
                <button
                  key={mPref}
                  type="button"
                  onClick={() => handleSelectPref(mPref)}
                  aria-pressed={pref === mPref}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs font-bold capitalize transition-colors',
                    pref === mPref ? 'bg-[#00C2B8] text-[#101D35]' : 'text-[#64748B] hover:text-[#101D35]',
                  )}
                >
                  {mPref}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleReplayAll}
              className="rounded-full bg-[#101D35] px-4 py-2 text-xs font-bold text-white hover:bg-[#1E2F50]"
            >
              Replay all
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* 1. ActionButton */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">1. ActionButton (G-05 / G-08 / G-09)</h2>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#64748B]">
                <input
                  type="checkbox"
                  checked={actionShouldFail}
                  onChange={(e) => setActionShouldFail(e.target.checked)}
                />
                Simulate error
              </label>
            </div>
            <p className="mt-1 text-sm text-[#64748B]">
              Locks minimum button width, delays spinner by 300ms, prevents flash under 500ms.
            </p>
            <div className="mt-5">
              <ActionButton
                labels={{
                  idle: 'Confirm reservation',
                  loading: 'Locking dates...',
                  success: 'Dates locked',
                  error: 'Retry failed lock',
                }}
                onAction={async () => {
                  await new Promise((r) => setTimeout(r, 700));
                  if (actionShouldFail) throw new Error('Simulated conflict');
                }}
              />
            </div>
          </section>

          {/* 2. HoldCountdown */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <h2 className="text-lg font-bold">2. HoldCountdown Ring (C-15)</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              One-time urgency pulse under 60s and server clock-skew compensation.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <HoldCountdown expiresAt={expiresAtIso} serverNow={serverNowIso} totalSeconds={900} />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleTriggerHold(720)}
                  className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold hover:bg-[#F8FAFC]"
                >
                  12:00 OK
                </button>
                <button
                  type="button"
                  onClick={() => handleTriggerHold(240)}
                  className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold hover:bg-[#F8FAFC]"
                >
                  04:00 Warn
                </button>
                <button
                  type="button"
                  onClick={() => handleTriggerHold(45)}
                  className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold hover:bg-[#F8FAFC]"
                >
                  00:45 Urgent
                </button>
              </div>
            </div>
          </section>

          {/* 3. Price NumberFlow */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <h2 className="text-lg font-bold">3. Price NumberFlow (C-12)</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Rolling en-IN digits across add-on selections, respecting reduced motion.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <Price
                value={priceValue}
                durationMs={Math.round(400 / speed)}
                className="drivo-tabular text-3xl font-extrabold"
              />
              <div className="flex gap-2">
                {[3499, 5240, 12990].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setPriceValue(val)}
                    className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold hover:bg-[#F8FAFC]"
                  >
                    ₹{val.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 4. Collapsible */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">4. Collapsible Grid (G-14 / G-23)</h2>
              <button
                type="button"
                onClick={() => setCollapsibleOpen((v) => !v)}
                className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold"
              >
                {collapsibleOpen ? 'Collapse' : 'Expand'}
              </button>
            </div>
            <div className="mt-4">
              <Collapsible open={collapsibleOpen}>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-sm text-[#64748B]">
                  Grid-template-rows animation collapses cleanly to 0fr without measuring scrollHeight in JavaScript.
                </div>
              </Collapsible>
            </div>
          </section>

          {/* 5. Sliding Tabs */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <h2 className="text-lg font-bold">5. Tab Indicator (G-15)</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              GPU transform-only underline indicator measured once via ResizeObserver.
            </p>
            <div ref={tabsRef} role="tablist" className="tabs mt-4 border-b border-[#E2E8F0] pb-1">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={cn(
                    'px-3 py-2 text-sm font-semibold transition-colors',
                    activeTab === t.id ? 'text-[#101D35]' : 'text-[#64748B]',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-sm text-[#64748B]">{selectedTabObj.detail}</p>
          </section>

          {/* 6. Skeleton & CheckCircle */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">6. Skeleton & CheckCircle (G-04 / A-11)</h2>
              <button
                type="button"
                onClick={() => setReplaySeed((s) => s + 1)}
                className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold"
              >
                Replay
              </button>
            </div>
            <div key={replaySeed} className="mt-4 flex items-center gap-6">
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-3/4" />
                <div className="skeleton h-4 w-1/2" />
              </div>
              <svg
                viewBox="0 0 48 48"
                width="48"
                height="48"
                fill="none"
                stroke="#007A74"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-label="Success checkmark preview"
              >
                <circle className="check-circle" cx="24" cy="24" r="20" pathLength={1} />
                <path className="check-tick" d="M15 24.5l6 6 12-13" pathLength={1} />
              </svg>
            </div>
          </section>

          {/* 7. Native Dialog Sheet */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <h2 className="text-lg font-bold">7. Native Dialog Sheet (G-11)</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Uses HTML dialog + CSS @starting-style top-layer entry and exit.
            </p>
            <button
              type="button"
              onClick={() => dialogRef.current?.showModal()}
              className="mt-5 rounded-full bg-[#101D35] px-5 py-2.5 text-sm font-bold text-white"
            >
              Open sheet dialog
            </button>

            <dialog
              ref={dialogRef}
              className="sheet m-auto max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 text-[#101D35] shadow-2xl"
            >
              <h3 className="text-lg font-extrabold">Transparent price preview</h3>
              <p className="mt-2 text-sm text-[#64748B]">
                Dialog enters using @starting-style without JavaScript animation loops.
              </p>
              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => dialogRef.current?.close()}
                  className="rounded-full bg-[#00C2B8] px-5 py-2 text-sm font-bold text-[#101D35]"
                >
                  Close
                </button>
              </div>
            </dialog>
          </section>

          {/* 8. Odometer & Studio Car Roll-In */}
          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">8. Odometer & Car Roll-In (L-05 / L-08)</h2>
              <button
                type="button"
                onClick={handleReplayAll}
                className="rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold"
              >
                Roll in
              </button>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <Odometer
                value={odoTarget}
                label="Trips completed"
                active={true}
                staggerIndex={0}
                durationMs={Math.round(900 / speed)}
              />
              <div className="drivo-car-studio relative h-24 w-48 overflow-hidden rounded-xl">
                <div data-reveal="" className={cn('h-full w-full', carRolledIn && 'is-in')}>
                  <svg
                    viewBox="0 0 240 120"
                    className="drivo-car-svg relative left-1/2 h-full w-40 overflow-visible"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M32 84 L36 60 C38 48 48 42 62 39 L86 21 C96 15 110 14 134 14 L158 14 C170 15 178 22 184 36 L198 46 C209 50 214 58 214 70 L214 84 C214 89 210 92 204 92 L190 92 A16 16 0 0 0 158 92 L82 92 A16 16 0 0 0 50 92 L40 92 C34 92 32 89 32 84 Z"
                      fill="#00C2B8"
                    />
                    <g className="drivo-car-wheel">
                      <circle cx="66" cy="92" r="15" fill="#101D35" />
                      <line x1="58" y1="92" x2="74" y2="92" stroke="#F8FAFC" strokeWidth="2.5" />
                    </g>
                    <g className="drivo-car-wheel">
                      <circle cx="174" cy="92" r="15" fill="#101D35" />
                      <line x1="166" y1="92" x2="182" y2="92" stroke="#F8FAFC" strokeWidth="2.5" />
                    </g>
                  </svg>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
