import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const FIRST_FACES = [/oranienbaum-latin-400-normal/, /prata-cyrillic-400-normal/, /source-serif-4-latin-wght-normal/, /source-serif-4-cyrillic-wght-normal/]
const PAGES: Record<string, RegExp> = {
  today: /app\/TodayPage\.tsx$/, quran: /app\/QuranPage\.tsx$/, tasbihat: /app\/TasbihatPage\.tsx$/, zikr: /app\/ZikrPage\.tsx$/,
  calendar: /app\/CalendarPage\.tsx$/, challenges: /app\/ChallengesPage\.tsx$/, camp: /app\/CampPage\.tsx$/, house: /app\/HousePage\.tsx$/,
  account: /app\/AccountPage\.tsx$/, orozo: /app\/OrozoPage\.tsx$/, kaza: /app\/KazaPage\.tsx$/, salah: /app\/SalahPage\.tsx$/, notes: /app\/NotesPage\.tsx$/, namaz: /app\/NamazPage\.tsx$/, qibla: /app\/QiblaPage\.tsx$/,
  'lang-en': /i18n\/en\.ts$/, 'lang-ru': /i18n\/ru\.ts$/,
}
/** The faces of the first screen are asked for early but let the script go first, and boot.js learns which files the opened page needs.
    The styles are taken out of the page and asked for by boot.js: a stylesheet in the page holds back the first paint, and with it the splash. */
const firstLoad = (): Plugin => ({
  name: 'first-load',
  apply: 'build',
  transformIndexHtml: { order: 'post', handler(page, ctx) {
    const sheets: string[] = []
    const html = page.replace(/\s*<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_all, href: string) => { sheets.push(href); return '' })
    const bundle = ctx.bundle ?? {}
    const files = Object.keys(bundle)
    const chunk = (f: string) => { const c = bundle[f]; return c?.type === 'chunk' ? c : null }
    const withImports = (f: string, seen = new Set<string>()): Set<string> => {
      if (!seen.has(f)) { seen.add(f); chunk(f)?.imports.forEach(x => withImports(x, seen)) }
      return seen
    }
    const entry = files.find(f => chunk(f)?.isEntry)
    const have = entry ? withImports(entry) : new Set<string>()
    const map: Record<string, string[]> = {}
    for (const [name, re] of Object.entries(PAGES)) {
      const f = files.find(x => { const c = chunk(x); return !!c?.facadeModuleId && re.test(c.facadeModuleId) })
      if (f) map[name] = [...withImports(f)].filter(x => !have.has(x))
    }
    map.css = sheets
    return { html, tags: [
      ...files.filter(f => f.endsWith('.woff2') && FIRST_FACES.some(r => r.test(f))).map(f => ({ tag: 'link', attrs: { rel: 'preload', href: `/${f}`, as: 'font', type: 'font/woff2', crossorigin: '', fetchpriority: 'low' }, injectTo: 'head' as const })),
      { tag: 'meta', attrs: { name: 'td-files', content: JSON.stringify(map) }, injectTo: 'head-prepend' as const },
    ] }
  } },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), firstLoad()],
  build: {
    target: 'es2022',
    rollupOptions: { output: {
      manualChunks: id => (id.includes('lucide-react') ? 'icons' : undefined),
    } },
  },
})
