import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Self-hosted fonts — no external CDN, so the app works offline and under a
// strict CSP. Noto Sans Bengali carries Bangla names, addresses and receipts;
// Roboto has no Bengali glyphs at all (plan.md §6.2).
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import '@fontsource/roboto/600.css'
import '@fontsource/roboto/700.css'
import '@fontsource/roboto-mono/400.css'
import '@fontsource/noto-sans-bengali/400.css'
import '@fontsource/noto-sans-bengali/500.css'
import '@fontsource/noto-sans-bengali/600.css'

import App from '@/app/App.tsx'
import { isMockMode } from '@/env'
import '@/styles/globals.css'

/*
 * The mock backend starts BEFORE React renders.
 *
 * `AuthProvider` reads the stored session during its first render and the
 * shells query immediately after, so a worker that is still registering would
 * let those first requests escape to a backend that is not running. Awaiting
 * it here costs one tick and removes the race entirely.
 *
 * In a real-backend build `vite.config.ts` aliases this import to a stub, so
 * MSW is not in the bundle at all.
 */
async function bootstrap() {
  /*
   * Looked up inside bootstrap, not at module scope: a function declaration is
   * hoisted, so TypeScript cannot know a module-level null check already ran
   * and the narrowing is lost at the closure boundary.
   */
  const rootElement = document.getElementById('root')
  if (!rootElement) {
    throw new Error('Root element #root was not found in index.html')
  }

  if (isMockMode) {
    const { startMockBackend } = await import('@/mocks/browser')
    await startMockBackend()
  }

  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void bootstrap()
