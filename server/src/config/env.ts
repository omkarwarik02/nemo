import { z } from 'zod';

/**
 * All configuration comes from environment variables, validated once at startup
 * so a missing secret fails loudly instead of at the first login.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().trim().optional().transform((v) => v || undefined),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('30d'),
  /** Groq powers voice answers (speech-to-text + understanding). Optional: without it, voice is off. */
  GROQ_API_KEY: z.string().trim().optional().transform((v) => v || undefined),
  GROQ_STT_MODEL: z.string().default('whisper-large-v3-turbo'),
  GROQ_CHAT_MODEL: z.string().default('openai/gpt-oss-20b'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';

if (isProd && !env.MONGODB_URI) {
  console.error('MONGODB_URI is required in production.');
  process.exit(1);
}
