import { z } from "zod";

// Node 20.6+/24 native .env loader. No .env in production (env vars are
// injected by the host), so failures there are ignored; a missing file in
// development means process.env simply has fewer values, which envSchema's
// defaults/validation already handle.
try {
  process.loadEnvFile();
} catch {
  // .env not found or unreadable — fall through to process.env as-is.
}

const envSchema = z
  .object({
    PORT: z.string().default("3000"),
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    UPLOAD_MAX_FILE_SIZE_BYTES: z.coerce.number().default(20 * 1024 * 1024), // 20MB
    UPLOAD_TEMP_DIR: z.string().default("./tmp/uploads"),
    SESSION_TTL_MS: z.coerce.number().default(30 * 60 * 1000), // 30 min
    CLEANUP_INTERVAL_MS: z.coerce.number().default(5 * 60 * 1000), // 5 min
    AI_PROVIDER: z.enum(["gemini", "mock"]).default("mock"),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
    AI_TIMEOUT_MS: z.coerce.number().default(30000), // 30s
    CORS_ORIGIN: z.string().url().default("http://localhost:5173"),
  })
  .superRefine((data, ctx) => {
    if (data.AI_PROVIDER === "gemini" && !data.GEMINI_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["GEMINI_API_KEY"],
        message: "GEMINI_API_KEY is required when AI_PROVIDER=gemini",
      });
    }
  });

export const config = envSchema.parse(process.env);