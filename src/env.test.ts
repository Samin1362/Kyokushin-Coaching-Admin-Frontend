import { describe, expect, it } from 'vitest'

import { parseEnv } from './env'

const valid = {
  VITE_API_BASE_URL: 'http://localhost:4000',
  VITE_ENV_LABEL: 'local',
  VITE_USE_MOCKS: 'false',
}

describe('parseEnv', () => {
  it('accepts a valid environment and coerces VITE_USE_MOCKS to a boolean', () => {
    const env = parseEnv({ ...valid, VITE_USE_MOCKS: 'true' })

    expect(env.VITE_USE_MOCKS).toBe(true)
    expect(env.VITE_ENV_LABEL).toBe('local')
  })

  it('rejects a missing API base URL rather than booting half-configured', () => {
    expect(() => parseEnv({ ...valid, VITE_API_BASE_URL: '' })).toThrow(
      /VITE_API_BASE_URL/,
    )
  })

  it('rejects an unknown environment label', () => {
    expect(() => parseEnv({ ...valid, VITE_ENV_LABEL: 'prod' })).toThrow(
      /VITE_ENV_LABEL/,
    )
  })

  it('rejects a non-boolean mock flag', () => {
    expect(() => parseEnv({ ...valid, VITE_USE_MOCKS: 'yes' })).toThrow(
      /VITE_USE_MOCKS/,
    )
  })
})

describe('isMockMode', () => {
  it('agrees with the validated env value', async () => {
    /*
     * It is deliberately derived from `import.meta.env` so the bundler can
     * fold it, which means it could drift from the schema-parsed value. In
     * the test env both are on.
     */
    const { env, isMockMode } = await import('./env')
    expect(isMockMode).toBe(env.VITE_USE_MOCKS)
  })
})
