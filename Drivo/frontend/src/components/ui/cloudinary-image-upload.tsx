'use client';

import { ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import Image from 'next/image';
import { type ChangeEvent, useId, useRef, useState } from 'react';
import { AuthToast } from '@/components/auth/auth-toast';
import { Button } from '@/components/ui/button';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import {
  type MediaPurpose,
  type UploadedCloudinaryImage,
  deleteCloudinaryImage,
  getOptimizedCloudinaryUrl,
  uploadImageToCloudinary,
} from '@/lib/media/cloudinary';
import { cn } from '@/lib/utils';

interface CloudinaryImageUploadProps {
  purpose: MediaPurpose;
  label?: string;
  helperText?: string;
  value?: UploadedCloudinaryImage | null;
  onUploaded?: (image: UploadedCloudinaryImage | null) => void;
  disabled?: boolean;
  className?: string;
}

export function CloudinaryImageUpload({
  purpose,
  label = 'Upload Image',
  helperText = 'JPEG, PNG, or WebP up to 5 MB.',
  value = null,
  onUploaded,
  disabled = false,
  className,
}: CloudinaryImageUploadProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || uploading || disabled) {
      return;
    }

    setError(null);
    setUploading(true);
    setProgress(5);

    try {
      const uploaded = await uploadImageToCloudinary(file, purpose, (pct) => {
        setProgress(pct);
      });
      onUploaded?.(uploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload image right now.');
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove() {
    if (!value || removing || uploading || disabled) {
      return;
    }
    setRemoving(true);
    setError(null);
    try {
      await deleteCloudinaryImage(value.publicId);
      onUploaded?.(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete uploaded image.');
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className={cn('space-y-2.5', className)}>
      <div className="flex items-center justify-between">
        <label htmlFor={inputId} className="text-sm font-semibold text-[#101D35]">
          {label}
        </label>
        <span className="text-xs text-[#64748B]">{helperText}</span>
      </div>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled || uploading}
        onChange={(e) => void handleFileChange(e)}
        className="sr-only"
      />

      {value ? (
        <div className="relative overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative h-24 w-36 shrink-0 overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
              <Image
                src={getOptimizedCloudinaryUrl(value.secureUrl, { width: 480, height: 320 })}
                alt={label}
                fill
                sizes="144px"
                className="object-cover"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-xs font-semibold text-[#101D35]">{value.publicId}</p>
              <p className="text-xs text-[#64748B]">
                {value.width > 0 ? `${value.width}×${value.height} • ` : ''}
                {Math.max(1, Math.round(value.bytes / 1024))} KB • {value.format.toUpperCase()}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={disabled || uploading || removing}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Replace
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={disabled || uploading || removing}
                  onClick={() => void handleRemove()}
                  className="gap-1 text-[#DC2626] hover:text-[#DC2626]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {removing ? 'Removing...' : 'Remove'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || uploading}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            'flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-6 text-center transition-colors',
            'hover:border-[#00C2B8] hover:bg-[#E6FAF9]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
            'disabled:cursor-not-allowed disabled:opacity-65',
          )}
        >
          {uploading ? (
            <div className="w-full max-w-xs space-y-2">
              <DrivoLoader size="sm" showLabel label={`Uploading... ${progress}%`} delayMs={0} />
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                <div
                  className="h-full rounded-full bg-[#00C2B8] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : (
            <>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6FAF9] text-[#007A74]">
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-[#101D35]">
                  <UploadCloud className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                  Choose image to upload
                </p>
                <p className="text-xs text-[#64748B]">{helperText}</p>
              </div>
            </>
          )}
        </button>
      )}

      {error && (
        <AuthToast variant="error" onDismiss={() => setError(null)}>
          {error}
        </AuthToast>
      )}
    </div>
  );
}
