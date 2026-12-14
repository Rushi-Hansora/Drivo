'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';
import { DRIVO_EASE } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';

interface FormErrorProps {
  id?: string;
  message?: string | null;
  className?: string;
}

export function FormError({ id, message, className }: FormErrorProps) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.p
          key={message}
          id={id}
          role="alert"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: DRIVO_EASE }}
          className={cn(
            'mt-1.5 flex items-start gap-1.5 text-xs font-medium text-[#DC2626]',
            className,
          )}
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </motion.p>
      )}
    </AnimatePresence>
  );
}
