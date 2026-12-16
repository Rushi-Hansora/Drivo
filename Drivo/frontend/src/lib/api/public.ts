import { z } from 'zod';

export const publicStatsDataSchema = z.object({
  vehicles: z.number().int().nonnegative(),
  owners: z.number().int().nonnegative(),
  cities: z.number().int().nonnegative(),
  completedTrips: z.number().int().nonnegative(),
  generatedAt: z.string().datetime(),
});

export type PublicStatsData = z.infer<typeof publicStatsDataSchema>;

const publicStatsEnvelopeSchema = z.object({
  data: publicStatsDataSchema,
});

export async function getPublicStatsServer(): Promise<PublicStatsData | null> {
  const baseUrl = (process.env.BACKEND_INTERNAL_URL ?? 'http://localhost:5000').replace(/\/$/, '');
  try {
    const response = await fetch(`${baseUrl}/api/v1/public/stats`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) {
      return null;
    }
    const json: unknown = await response.json();
    const parsed = publicStatsEnvelopeSchema.safeParse(json);
    return parsed.success ? parsed.data.data : null;
  } catch {
    return null;
  }
}

export async function fetchPublicStatsClient(): Promise<PublicStatsData> {
  const response = await fetch('/api/v1/public/stats', {
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch public stats (${response.status})`);
  }
  const json: unknown = await response.json();
  const parsed = publicStatsEnvelopeSchema.safeParse(json);
  if (!parsed.success) {
    throw new Error('Invalid public stats response shape');
  }
  return parsed.data.data;
}
