import { DrivoLoader, type DrivoLoaderProps } from '@/components/ui/DrivoLoader';

export function AuthLoader({
  size = 'md',
  label = 'Loading...',
  showLabel = true,
  delayMs = 0,
  ...props
}: DrivoLoaderProps) {
  return (
    <DrivoLoader
      size={size}
      label={label}
      showLabel={showLabel}
      delayMs={delayMs}
      {...props}
    />
  );
}
