'use client';

import { type ButtonHTMLAttributes, useEffect, useRef, useState } from 'react';

export type ActionState = 'idle' | 'loading' | 'success' | 'error';

type Labels = {
  idle: string;
  loading: string;
  success: string;
  error: string;
};

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'children'> & {
  onAction: () => Promise<void>;
  labels: Labels;
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function ActionButton({ onAction, labels, className, ...rest }: Props) {
  const [state, setState] = useState<ActionState>('idle');
  const [spinner, setSpinner] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function run() {
    if (busy.current) {
      return;
    }
    busy.current = true;
    const el = ref.current;
    if (el) {
      el.style.minWidth = `${el.offsetWidth}px`;
    }

    setState('loading');
    let spinnerShownAt = 0;
    const timer = setTimeout(() => {
      if (!mounted.current) return;
      spinnerShownAt = performance.now();
      setSpinner(true);
    }, 300);

    let ok = true;
    try {
      await onAction();
    } catch {
      ok = false;
    }

    clearTimeout(timer);
    if (spinnerShownAt) {
      const shown = performance.now() - spinnerShownAt;
      if (shown < 500) {
        await sleep(500 - shown);
      }
    }

    if (!mounted.current) {
      busy.current = false;
      return;
    }

    setSpinner(false);
    setState(ok ? 'success' : 'error');
    busy.current = false;

    if (ok) {
      await sleep(1200);
      if (!mounted.current) return;
      setState('idle');
      if (el) {
        el.style.minWidth = '';
      }
    }
  }

  return (
    <button
      ref={ref}
      type="button"
      className={['action-btn', className].filter(Boolean).join(' ')}
      data-state={state}
      data-spinner={spinner}
      aria-busy={state === 'loading'}
      aria-disabled={state === 'loading'}
      onClick={() => void run()}
      {...rest}
    >
      <span className="action-btn__icon" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle className="action-btn__spin" cx="12" cy="12" r="9" pathLength={1} />
          <path className="action-btn__tick" d="M7 12.5l3.2 3.2L17 9" pathLength={1} />
        </svg>
      </span>
      <span className="action-btn__label">{labels[state]}</span>
      <span className="sr-only" role="status">
        {state === 'success' ? labels.success : state === 'error' ? labels.error : ''}
      </span>
    </button>
  );
}
