'use client';

import { AlertTriangle, Eye, EyeOff } from 'lucide-react';
import { type FocusEvent, type KeyboardEvent, forwardRef, useState } from 'react';
import { AuthInput, type AuthInputProps } from './auth-input';

export type PasswordInputProps = Omit<AuthInputProps, 'type' | 'rightSlot'>;

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ onKeyDown, onKeyUp, onFocus, onBlur, ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    const [capsLockOn, setCapsLockOn] = useState(false);

    const updateCapsLock = (event: KeyboardEvent<HTMLInputElement>) => {
      if (typeof event.getModifierState === 'function') {
        setCapsLockOn(event.getModifierState('CapsLock'));
      }
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
      updateCapsLock(event);
      onKeyDown?.(event);
    };

    const handleKeyUp = (event: KeyboardEvent<HTMLInputElement>) => {
      updateCapsLock(event);
      onKeyUp?.(event);
    };

    const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
      onFocus?.(event);
    };

    const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
      setCapsLockOn(false);
      onBlur?.(event);
    };

    return (
      <div className="w-full">
        <AuthInput
          ref={ref}
          type={visible ? 'text' : 'password'}
          onKeyDown={handleKeyDown}
          onKeyUp={handleKeyUp}
          onFocus={handleFocus}
          onBlur={handleBlur}
          rightSlot={
            <button
              type="button"
              onClick={() => setVisible((prev) => !prev)}
              aria-label={visible ? 'Hide password' : 'Show password'}
              aria-pressed={visible}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              {visible ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          }
          {...props}
        />

        {capsLockOn && (
          <p
            role="status"
            className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Caps Lock is on</span>
          </p>
        )}
      </div>
    );
  },
);

PasswordInput.displayName = 'PasswordInput';
