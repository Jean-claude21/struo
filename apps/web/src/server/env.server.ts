/** Environment, read once. Never logged: only names and « set / empty » are ever printed. */
export interface Env {
  APP_BASE_URL: string;
  APP_ENV: 'development' | 'test' | 'production';
  DATABASE_URL: string;
  DATABASE_OWNER_URL: string;
  BETTER_AUTH_SECRET: string;
  SECRETS_KEY: string;
  PLATFORM_ADMIN_EMAILS: string[];
  S3: { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string } | null;
  STORAGE_DIR: string;
  RESEND_API_KEY: string;
  MAIL_FROM: string;
  WHATSAPP_TOKEN: string;
  WHATSAPP_PHONE_NUMBER_ID: string;
  OPENAI_API_KEY: string;
  OPENAI_MODEL: string;
  OPENAI_TRANSCRIBE_MODEL: string;
  /** The assistant's model on the company's key (spec 034). */
  OPENAI_AGENT_MODEL: string;
  /** Sign in with ChatGPT (OpenAI partner programme): empty until OpenAI issues the client. */
  OPENAI_SIWC_CLIENT_ID: string;
  OPENAI_SIWC_CLIENT_SECRET: string;
  /** The platform's Chariow store (subscriptions sold as licences, spec 038). */
  CHARIOW_API_KEY: string;
  /** Spec 069: signing secret(s) of the store's Pulse (`whsec_…`, comma-separated to rotate). */
  CHARIOW_PULSE_SECRET: string;
  /** Web Push (spec 051): the application's VAPID key pair. Empty: no phone notifications. */
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  JOBS_ENABLED: boolean;
  PLATFORM_MONEROO_SECRET_KEY: string;
  PLATFORM_MONEROO_WEBHOOK_SECRET: string;
  PAYMENTS_SIMULATOR: boolean;
  /** Monitoring (spec 041): error tracker and audience analytics; empty = off. */
  SENTRY_DSN: string;
  UMAMI_WEBSITE_ID: string;
  UMAMI_SCRIPT_URL: string;
  APP_VERSION: string;
  /** Try without an account (spec 042): on unless DEMO_ENABLED=false; copies kept ready in advance. */
  DEMO_ENABLED: boolean;
  DEMO_POOL: number;
  /** Spec 103: connections of the application pool (struo_app), per server process. */
  DB_POOL_MAX: number;
}

const read = (name: string, fallback = '') => (process.env[name] ?? fallback).trim();

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const appEnv = read('APP_ENV', process.env.NODE_ENV === 'production' ? 'production' : 'development');
  const s3Bucket = read('S3_BUCKET');
  cached = {
    APP_BASE_URL: read('APP_BASE_URL', 'http://localhost:3000').replace(/\/$/u, ''),
    APP_ENV: appEnv === 'production' || appEnv === 'test' ? appEnv : 'development',
    DATABASE_URL: read('DATABASE_URL'),
    DATABASE_OWNER_URL: read('DATABASE_OWNER_URL'),
    BETTER_AUTH_SECRET: read('BETTER_AUTH_SECRET', appEnv === 'production' ? '' : 'dev-secret-not-for-production-0123456789'),
    SECRETS_KEY: read('SECRETS_KEY'),
    PLATFORM_ADMIN_EMAILS: read('PLATFORM_ADMIN_EMAILS')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
    S3: s3Bucket
      ? {
          endpoint: read('S3_ENDPOINT'),
          region: read('S3_REGION', 'auto'),
          bucket: s3Bucket,
          accessKeyId: read('S3_ACCESS_KEY_ID'),
          secretAccessKey: read('S3_SECRET_ACCESS_KEY'),
        }
      : null,
    STORAGE_DIR: read('STORAGE_DIR', './storage'),
    RESEND_API_KEY: read('RESEND_API_KEY'),
    MAIL_FROM: read('MAIL_FROM', 'Struo <noreply@struo.local>'),
    WHATSAPP_TOKEN: read('WHATSAPP_TOKEN'),
    WHATSAPP_PHONE_NUMBER_ID: read('WHATSAPP_PHONE_NUMBER_ID'),
    OPENAI_API_KEY: read('OPENAI_API_KEY'),
    OPENAI_MODEL: read('OPENAI_MODEL', 'gpt-4o-mini'),
    OPENAI_TRANSCRIBE_MODEL: read('OPENAI_TRANSCRIBE_MODEL', 'whisper-1'),
    OPENAI_AGENT_MODEL: read('OPENAI_AGENT_MODEL', 'gpt-6-luna'),
    OPENAI_SIWC_CLIENT_ID: read('OPENAI_SIWC_CLIENT_ID'),
    OPENAI_SIWC_CLIENT_SECRET: read('OPENAI_SIWC_CLIENT_SECRET'),
    CHARIOW_API_KEY: read('CHARIOW_API_KEY'),
    CHARIOW_PULSE_SECRET: read('CHARIOW_PULSE_SECRET'),
    VAPID_PUBLIC_KEY: read('VAPID_PUBLIC_KEY'),
    VAPID_PRIVATE_KEY: read('VAPID_PRIVATE_KEY'),
    JOBS_ENABLED: read('JOBS_ENABLED', 'true') !== 'false',
    PLATFORM_MONEROO_SECRET_KEY: read('PLATFORM_MONEROO_SECRET_KEY'),
    PLATFORM_MONEROO_WEBHOOK_SECRET: read('PLATFORM_MONEROO_WEBHOOK_SECRET'),
    // The payment simulator never runs in production unless explicitly allowed (demo instance).
    PAYMENTS_SIMULATOR: appEnv !== 'production' || read('PAYMENTS_SIMULATOR') === 'true',
    SENTRY_DSN: read('SENTRY_DSN'),
    UMAMI_WEBSITE_ID: read('UMAMI_WEBSITE_ID'),
    UMAMI_SCRIPT_URL: read('UMAMI_SCRIPT_URL'),
    APP_VERSION: read('APP_VERSION'),
    DEMO_ENABLED: appEnv !== 'test' && read('DEMO_ENABLED', 'true') !== 'false',
    DEMO_POOL: Math.max(0, Math.min(10, Number(read('DEMO_POOL', '2')) || 0)),
    DB_POOL_MAX: Math.max(2, Math.min(100, Number(read('DB_POOL_MAX', '10')) || 10)),
  };
  if (!cached.DATABASE_URL) throw new Error('DATABASE_URL is empty.');
  if (!cached.BETTER_AUTH_SECRET) throw new Error('BETTER_AUTH_SECRET is empty.');
  return cached;
}
