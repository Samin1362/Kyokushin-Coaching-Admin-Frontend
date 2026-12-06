/**
 * Stub swapped in by `vite.config.ts` when mocks are off.
 *
 * A dynamic import behind a false constant is still emitted as a chunk, so
 * MSW would ship to production without this alias.
 */
export async function startMockBackend(): Promise<void> {
  // No mock backend in this build.
}
