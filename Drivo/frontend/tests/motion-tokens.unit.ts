import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

function readCssVars(cssText: string): Record<string, string> {
  const rootMatch = cssText.match(/:root\s*\{([\s\S]*?)\}/);
  assert.ok(rootMatch, 'Could not find :root block in src/app/motion.css');
  const vars: Record<string, string> = {};
  const re = /(--[a-z-]+)\s*:\s*([^;]+);/gi;
  for (const match of rootMatch[1].matchAll(re)) {
    vars[match[1]] = match[2].trim();
  }
  return vars;
}

function parseBezier(cssValue: string): [number, number, number, number] {
  const m = cssValue.match(/cubic-bezier\(([^)]+)\)/);
  assert.ok(m, `Expected cubic-bezier(...) in "${cssValue}"`);
  const parts = m[1].split(',').map((s) => Number(s.trim()));
  assert.equal(parts.length, 4);
  return parts as [number, number, number, number];
}

function readTsDurations(tsText: string): Record<string, number> {
  const durBlock = tsText.match(/export const dur\s*=\s*\{([\s\S]*?)\}\s*as const/);
  assert.ok(durBlock, 'Could not find `export const dur` in src/lib/motion/tokens.ts');
  const out: Record<string, number> = {};
  for (const m of durBlock[1].matchAll(/([a-z]+)\s*:\s*(\d+)/gi)) {
    out[m[1]] = Number(m[2]);
  }
  return out;
}

function readTsEasings(tsText: string): Record<string, [number, number, number, number]> {
  const easeBlock = tsText.match(/export const ease\s*=\s*\{([\s\S]*?)\}\s*as const/);
  assert.ok(easeBlock, 'Could not find `export const ease` in src/lib/motion/tokens.ts');
  const out: Record<string, [number, number, number, number]> = {};
  for (const m of easeBlock[1].matchAll(/([a-z]+)\s*:\s*\[([^\]]+)\]/gi)) {
    out[m[1]] = m[2].split(',').map((n) => Number(n.trim())) as [number, number, number, number];
  }
  return out;
}

test('CSS motion tokens in motion.css match TS tokens in tokens.ts', () => {
  const cssPath = path.resolve(process.cwd(), 'src/app/motion.css');
  const tsPath = path.resolve(process.cwd(), 'src/lib/motion/tokens.ts');

  const cssVars = readCssVars(fs.readFileSync(cssPath, 'utf8'));
  const tsText = fs.readFileSync(tsPath, 'utf8');
  const dur = readTsDurations(tsText);
  const ease = readTsEasings(tsText);

  assert.equal(cssVars['--dur-instant'], `${dur.instant}ms`);
  assert.equal(cssVars['--dur-fast'], `${dur.fast}ms`);
  assert.equal(cssVars['--dur-base'], `${dur.base}ms`);
  assert.equal(cssVars['--dur-moderate'], `${dur.moderate}ms`);
  assert.equal(cssVars['--dur-slow'], `${dur.slow}ms`);
  assert.equal(cssVars['--dur-expressive'], `${dur.expressive}ms`);

  assert.deepEqual(parseBezier(cssVars['--ease-out']), ease.out);
  assert.deepEqual(parseBezier(cssVars['--ease-in']), ease.in);
  assert.deepEqual(parseBezier(cssVars['--ease-io']), ease.io);
});

test('GSAP wrapper in src/lib/motion/gsap.ts aligns with tokens.ts and enforces stagger cap', () => {
  const gsapPath = path.resolve(process.cwd(), 'src/lib/motion/gsap.ts');
  const gsapText = fs.readFileSync(gsapPath, 'utf8');

  for (const key of ['instant', 'fast', 'base', 'moderate', 'slow', 'expressive']) {
    assert.ok(
      gsapText.includes(`${key}: durSec(dur.${key})`),
      `Expected gsapDur.${key} to derive from tokens.ts dur.${key}`,
    );
  }
  assert.ok(gsapText.includes('ScrollTrigger'), 'Expected ScrollTrigger registration in gsap.ts');
  assert.ok(gsapText.includes('useGSAP'), 'Expected @gsap/react useGSAP integration in gsap.ts');
  assert.ok(
    gsapText.includes('isReducedMotionActive'),
    'Expected reduced-motion guard inside gsap.ts',
  );
  assert.ok(gsapText.includes('cappedStagger'), 'Expected cappedStagger helper in gsap.ts');
});

test('Lenis wrapper in src/lib/motion/lenis.ts syncs with GSAP ScrollTrigger and honors reduced motion', () => {
  const lenisPath = path.resolve(process.cwd(), 'src/lib/motion/lenis.ts');
  const lenisText = fs.readFileSync(lenisPath, 'utf8');

  assert.ok(
    lenisText.includes('DRIVO_HEADER_OFFSET = -68'),
    'Expected -68px anchor offset matching --header-h',
  );
  assert.ok(
    lenisText.includes("lenis.on('scroll', ScrollTrigger.update)"),
    'Expected ScrollTrigger.update listener on Lenis scroll',
  );
  assert.ok(
    lenisText.includes('gsap.ticker.add(tick)') && lenisText.includes('gsap.ticker.lagSmoothing(0)'),
    'Expected GSAP ticker loop and lagSmoothing(0) sync',
  );
  assert.ok(
    lenisText.includes('isReducedMotionActive()'),
    'Expected reduced-motion guard skipping Lenis setup when reduced',
  );
  assert.ok(
    lenisText.includes('stopInertiaOnNavigate: true') && lenisText.includes('syncTouch: false'),
    'Expected safe mobile/navigation Lenis defaults',
  );
});
