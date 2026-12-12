import type { Lang } from '../core/model'
export interface Preferences {
  lang: Lang
  theme: 'dark' | 'light' | 'system'
  left: number
  right: number
  bottom: number
}
export type Translate = (es: string, en: string) => string
export function translator(lang: Lang): Translate {
  return (es, en) => (lang === 'es' ? es : en)
}
export function initialPrefs(): Preferences {
  const defaults: Preferences = { lang: 'es', theme: 'dark', left: 268, right: 294, bottom: 318 }
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem('motion.preferences') ?? '{}') }
  } catch {
    return defaults
  }
}
export interface Shared {
  prefs: Preferences
  t: Translate
  settings: () => void
  notify: (v: string) => void
  apply: (patch: Partial<Preferences>) => void
}
