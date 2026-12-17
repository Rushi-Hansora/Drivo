import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function loadTsModule<T>(relativePath: string, globals: Record<string, unknown> = {}): T {
  const fullPath = path.resolve(process.cwd(), relativePath);
  const source = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });

  const mod: { exports: Record<string, unknown> } = { exports: {} };
  const context = vm.createContext({
    module: mod,
    exports: mod.exports,
    RegExp,
    ...globals,
  });
  vm.runInContext(transpiled.outputText, context);
  return mod.exports as T;
}

type VerifyStateModule = {
  verdictOf: (
    claims: Array<{ id: string; text: string; status: string; liveValue?: string }>,
  ) => string;
  verifyReducer: (state: Record<string, unknown>, ev: Record<string, unknown>) => Record<string, unknown>;
};

type MotionPrefModule = {
  MOTION_COOKIE: string;
  parseMotionPref: (v: string | undefined) => 'system' | 'reduced' | 'full';
  getSavedMotionPref: () => 'system' | 'reduced' | 'full';
  isReducedMotionActive: () => boolean;
  saveMotionPref: (pref: 'system' | 'reduced' | 'full') => void;
};

test('verifyReducer and verdictOf enforce Prahari claim transition invariants', () => {
  const { verdictOf, verifyReducer } = loadTsModule<VerifyStateModule>(
    'src/lib/prahari/verify-state.ts',
  );

  assert.equal(verdictOf([{ id: '1', text: 'A', status: 'unverifiable' }]), 'unverified');
  assert.equal(
    verdictOf([
      { id: '1', text: 'A', status: 'verified' },
      { id: '2', text: 'B', status: 'unverifiable' },
    ]),
    'partial',
  );
  assert.equal(
    verdictOf([
      { id: '1', text: 'A', status: 'verified' },
      { id: '2', text: 'B', status: 'mismatch' },
    ]),
    'flagged',
  );
  assert.equal(verdictOf([{ id: '1', text: 'A', status: 'verified' }]), 'verified');

  let state = verifyReducer({ phase: 'idle' }, { type: 'ask' });
  assert.equal(state.phase, 'generating');

  // Out-of-order claims before answer must be ignored cleanly
  assert.equal(verifyReducer(state, { type: 'claims', claims: [] }), state);

  state = verifyReducer(state, { type: 'answer', answer: 'Available in Ahmedabad.' });
  assert.equal(state.phase, 'generated');

  state = verifyReducer(state, {
    type: 'claims',
    claims: [
      { id: 'c1', text: 'In Ahmedabad', status: 'pending' },
      { id: 'c2', text: '₹1,499/day', status: 'pending' },
    ],
  });
  assert.equal(state.phase, 'verifying');

  state = verifyReducer(state, { type: 'claimResult', id: 'c1', status: 'verified' });
  assert.equal(state.phase, 'verifying');

  state = verifyReducer(state, {
    type: 'claimResult',
    id: 'c2',
    status: 'mismatch',
    liveValue: '₹1,699/day',
  });
  assert.equal(state.phase, 'done');
  assert.equal(state.verdict, 'flagged');

  assert.deepEqual({ ...verifyReducer(state, { type: 'reset' }) }, { phase: 'idle' });
});

test('motion-pref helpers manage cookies, OS reduced-motion fallback, and explicit full override', () => {
  let cookieStore = '';
  let attrValue: string | null = null;
  let osReduced = false;
  const dispatched: string[] = [];

  class MockCustomEvent {
    type: string;
    detail: unknown;
    constructor(type: string, init?: { detail?: unknown }) {
      this.type = type;
      this.detail = init?.detail;
    }
  }

  const mockDocument = {
    get cookie() {
      return cookieStore;
    },
    set cookie(next: string) {
      const pair = next.split(';')[0] ?? '';
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) return;
      const key = pair.slice(0, eqIdx).trim();
      const val = pair.slice(eqIdx + 1).trim();
      cookieStore = next.includes('Max-Age=0') ? '' : `${key}=${val}`;
    },
    documentElement: {
      getAttribute: (name: string) => (name === 'data-motion' ? attrValue : null),
      setAttribute: (name: string, val: string) => {
        if (name === 'data-motion') attrValue = val;
      },
    },
  };

  const mockWindow = {
    matchMedia: () => ({ matches: osReduced }),
    dispatchEvent: (ev: { type: string }) => {
      dispatched.push(ev.type);
      return true;
    },
  };

  const mod = loadTsModule<MotionPrefModule>('src/lib/motion/motion-pref.ts', {
    document: mockDocument,
    window: mockWindow,
    location: { protocol: 'http:' },
    CustomEvent: MockCustomEvent,
  });

  assert.equal(mod.parseMotionPref('full'), 'full');
  assert.equal(mod.parseMotionPref('reduced'), 'reduced');
  assert.equal(mod.parseMotionPref('unexpected'), 'system');

  // OS reduced + system preference => reduced
  osReduced = true;
  attrValue = null;
  assert.equal(mod.isReducedMotionActive(), true);

  // Explicit 'full' overrides OS reduced-motion
  mod.saveMotionPref('full');
  assert.equal(mod.getSavedMotionPref(), 'full');
  assert.equal(attrValue, 'full');
  assert.equal(mod.isReducedMotionActive(), false);
  assert.deepEqual(dispatched, ['drivo:motion-pref']);

  // Resetting to 'system' clears cookie and falls back to OS reduced
  mod.saveMotionPref('system');
  assert.equal(mod.getSavedMotionPref(), 'system');
  assert.equal(attrValue, 'reduced');
  assert.equal(mod.isReducedMotionActive(), true);
});

test('route-loading store notifies listeners cleanly on start and stop transitions', () => {
  type RouteLoadingModule = {
    startRouteTransition: () => void;
    stopRouteTransition: () => void;
    isRouteTransitionPending: () => boolean;
    subscribeRouteTransition: (listener: () => void) => () => void;
  };

  const mod = loadTsModule<RouteLoadingModule>('src/lib/navigation/route-loading.ts', {
    window: undefined,
    setTimeout,
    clearTimeout,
  });

  let notifications = 0;
  const unsubscribe = mod.subscribeRouteTransition(() => {
    notifications += 1;
  });

  assert.equal(mod.isRouteTransitionPending(), false);
  mod.startRouteTransition();
  assert.equal(mod.isRouteTransitionPending(), true);
  assert.equal(notifications, 1);

  // Calling start again while already active must not double-notify
  mod.startRouteTransition();
  assert.equal(notifications, 1);

  mod.stopRouteTransition();
  assert.equal(mod.isRouteTransitionPending(), false);
  assert.equal(notifications, 2);

  unsubscribe();
});
