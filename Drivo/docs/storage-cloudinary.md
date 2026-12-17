# Vehicle Photo Storage Architecture (Cloudinary + LocalDisk Fallback)

Drivo isolates vehicle image persistence behind the `MediaStorage` interface defined in [`media-storage.ts`](file:///d:/sem%208%20project/Drivo/backend/src/modules/listings/media-storage.ts):

```ts
export interface MediaStorage {
  put(key: string, buffer: Buffer): Promise<void>;
  delete(keys: readonly string[]): Promise<void>;
  publicUrl(key: string): string;
}
```

## Security & Processing Flow

1. All vehicle photo uploads arrive as a single-file multipart request (`POST /api/v1/owner/vehicles/:id/photos`) bounded to **5 MiB (`5,242,880` bytes)**.
2. The server verifies ownership (`404` for other owners), checks magic bytes via `file-type`, limits concurrency via an in-process semaphore (`2`), enforces minimum `800×600` dimensions, auto-orients pixels with `sharp`, and **strips all EXIF/GPS metadata** before producing `480`, `960`, and `1600` px WebP variants plus a `< 1 KB` `blurDataUrl`.
3. Original unstripped uploads are **never stored or served**.
4. Replacing or deleting a slot updates PostgreSQL transactionally first, and only deletes old image assets after commit.

## Storage Adapters

- **`CloudinaryMediaStorage` (Production / Cloudinary-configured environments):**
  - Activated automatically by `resolveDefaultMediaStorage()` when `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` are configured (outside test runs).
  - Uploads the already-stripped WebP variant buffers via `cloudinary.uploader.upload_stream` under deterministic UUID public IDs (`{CLOUDINARY_UPLOAD_FOLDER}/vehicles/{vehicleId}/{photoId}-{width}`), and returns HTTPS `res.cloudinary.com` delivery URLs (`publicUrl`).
  - Uses zero AWS or S3 dependencies.
- **`LocalDiskStorage` (Offline Dev / CI / Test Fallback):**
  - Writes variants to `UPLOAD_DIR` (Docker named volume `drivo_uploads`) and serves them via `/media/*` with `dotfiles: 'deny'`, `Cache-Control: public, max-age=31536000, immutable`, and `X-Content-Type-Options: nosniff`.
