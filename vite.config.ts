import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The faces the first screen is set in (the display face's Latin figures and
// its Cyrillic partner, the text face in both alphabets) are asked for at
// once, with the page itself: without this the browser finds them only once
// the text is laid out, and the first frames show a fallback face that then
// jumps (the prayer's name on My Day was the most visible).
const FIRST_FACES = [/oranienbaum-latin-400-normal/, /prata-cyrillic-400-normal/, /source-serif-4-latin-opsz-normal/, /source-serif-4-cyrillic-opsz-normal/]
const preloadFaces = (): Plugin => ({
  name: 'preload-first-faces',
  apply: 'build',
  transformIndexHtml(_html, ctx) {
    const files = Object.keys(ctx.bundle ?? {}).filter(f => f.endsWith('.woff2') && FIRST_FACES.some(r => r.test(f)))
    return files.map(f => ({ tag: 'link', attrs: { rel: 'preload', href: `/${f}`, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head' as const }))
  },
})

// https://vite.dev/config/
// ES2022: the language file is loaded with a top-level await (src/i18n/index.ts),
// so only the chosen language is downloaded. Every browser from 2021 on has it.
export default defineConfig({
  plugins: [react(), tailwindcss(), preloadFaces()],
  build: { target: 'es2022' },
})
