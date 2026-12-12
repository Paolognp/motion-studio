import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/wght.css'
import '@fontsource-variable/inter/wght-italic.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import './styles/main.css'
import { App } from './app/App'
async function start() {
  await Promise.allSettled(
    ['700 16px "Inter Variable"', '400 16px "IBM Plex Mono"', 'italic 16px "Inter Variable"'].map((f) =>
      document.fonts.load(f),
    ),
  )
  createRoot(document.querySelector('#root')!).render(<App />)
  if (import.meta.env.PROD && 'serviceWorker' in navigator)
    void navigator.serviceWorker.register('./sw.js').catch((e) => console.warn(e))
}
void start()
