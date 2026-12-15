import { z } from 'zod';

export const publicStatsDataSchema = z.object({
  vehicles: z.number().int().nonnegative(),
  owners: z.number().int().nonnegative(),
  cities: z.number().int().nonnegative(),
  completedTrips: z.number().int().nonnegative(),
  generatedAt: z.string().datetime(),
});

export type PublicStatsData = z.infer<typeof publicStatsDataSchema>;
