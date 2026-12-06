import { envSchema, formatEnvIssues, type Env } from './env.schema'

/**
 * Validated twice: once by the Vite build (`vite.config.ts`) so a misconfigured
 * deployment fails the build rather than shipping a white screen, and once here
 * at boot so a stale or hand-edited bundle still fails loudly.
 */
export type { Env }
export { envSchema }

export function parseEnv(source: unknown): Env {
  const result = envSchema.safeParse(source)

  if (!result.success) {
    throw new Error(
      `Invalid environment configuration.\n${formatEnvIssues(result.error)}\n\n` +
        'Copy .env.example to .env and fill in the required values.',
    )
  }

  return result.data
}

export const env = parseEnv(import.meta.env)

export const isProduction = env.VITE_ENV_LABEL === 'production'

/**
 * Whether the mock backend is on.
 *
 * Written as a comparison against `import.meta.env` rather than read off the
 * parsed object, even though the schema has already validated the same value.
 * Vite substitutes `import.meta.env.VITE_USE_MOCKS` with a string literal at
 * build time, so this folds to a constant and the bundler can drop every
 * branch behind it.
 *
 * Reading `env.VITE_USE_MOCKS` instead is opaque to the bundler, and it
 * shipped the mock account list and the whole 65 kB design gallery into a
 * production build as unreachable code.
 */
export const isMockMode = import.meta.env.VITE_USE_MOCKS === 'true'

/** Versioned API root — every request in api/client.ts is built from this. */
export const API_URL = `${env.VITE_API_BASE_URL.replace(/\/$/, '')}/api/v1`
