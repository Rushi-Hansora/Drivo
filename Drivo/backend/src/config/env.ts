import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const booleanFromEnv = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0', ''])])
  .transform((val) => val === true || val === 'true' || val === '1')
  .default(false);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    TRUST_PROXY: z.coerce.number().int().min(0).default(1),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    TEST_DATABASE_URL: z.string().optional(),

    JWT_ACCESS_SECRET: z.string().min(64, 'JWT_ACCESS_SECRET must be at least 64 characters'),
    JWT_KEY_ID: z.string().min(1).default('v1'),
    JWT_ISSUER: z.string().min(1).default('drivo-api'),
    JWT_AUDIENCE: z.string().min(1).default('drivo-web'),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(1800),
    SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(604800),
    REFRESH_GRACE_SECONDS: z.coerce.number().int().min(0).default(15),

    REFRESH_COOKIE_NAME: z.string().min(1).default('drivo_rt'),
    COOKIE_SECURE: booleanFromEnv,
    CORS_ALLOWED_ORIGINS: z.string().optional(),
    CORS_ORIGIN: z.string().optional(),
    FRONTEND_URL: z.string().url().default('http://localhost:3000'),

    ARGON2_MEMORY_KIB: z.coerce.number().int().positive().default(19456),
    ARGON2_TIME_COST: z.coerce.number().int().positive().default(2),
    ARGON2_PARALLELISM: z.coerce.number().int().positive().default(1),

    SMTP_HOST: z.string().min(1).default('localhost'),
    SMTP_PORT: z.coerce.number().int().positive().default(1025),
    SMTP_SECURE: booleanFromEnv,
    SMTP_USER: z.string().optional().default(''),
    SMTP_PASS: z.string().optional().default(''),
    MAIL_FROM: z.string().min(1).default('Drivo <no-reply@drivo.local>'),

    OTEL_ENABLED: booleanFromEnv,
    OTEL_SERVICE_NAME: z.string().min(1).default('drivo-backend'),
    OTEL_EXPORTER_OTLP_ENDPOINT: z.string().url().default('http://localhost:4318'),
    LOKI_URL: z.string().optional().default(''),
    METRICS_TOKEN: z.string().optional().default(''),

    CLOUDINARY_CLOUD_NAME: z.string().trim().optional().default(''),
    CLOUDINARY_API_KEY: z.string().trim().optional().default(''),
    CLOUDINARY_API_SECRET: z.string().trim().optional().default(''),
    CLOUDINARY_UPLOAD_FOLDER: z.string().trim().min(1).default('drivo'),

    UPLOAD_DIR: z.string().trim().min(1).default('uploads'),
    MEDIA_PUBLIC_BASE_URL: z.string().trim().min(1).default('/media'),
    LISTING_REVIEW_REQUIRED: booleanFromEnv,
    MAX_PHOTO_BYTES: z.coerce.number().int().positive().max(5_242_880).default(5_242_880),
    // Added 2026-12-25 (Ticket KYC-01)
    KYC_ENCRYPTION_KEY: z.string().trim().optional().default(''),
    KYC_HASH_KEY: z.string().trim().optional().default(''),
    KYC_MIN_DRIVER_AGE: z.coerce.number().int().min(18).max(60).default(18),
    KYC_SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(300).default(120),
    PRAHARI_OCR_ENABLED: booleanFromEnv,
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && !data.COOKIE_SECURE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true in production',
      });
    }
    if (data.NODE_ENV === 'production') {
      // Added 2026-12-25 (Ticket KYC-01): Require strong KYC PII keys in production
      if (data.KYC_ENCRYPTION_KEY.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['KYC_ENCRYPTION_KEY'],
          message: 'KYC_ENCRYPTION_KEY must be at least 32 characters in production',
        });
      }
      if (data.KYC_HASH_KEY.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['KYC_HASH_KEY'],
          message: 'KYC_HASH_KEY must be at least 32 characters in production',
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const rawOrigins =
  parsed.data.CORS_ALLOWED_ORIGINS ??
  parsed.data.CORS_ORIGIN ??
  'http://localhost:3000,http://localhost:3001';

export const env = {
  ...parsed.data,
  corsOrigins: rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
