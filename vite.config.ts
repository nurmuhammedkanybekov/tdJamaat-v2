import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const FIRST_FACES = [/oranienbaum-latin-400-normal/, /prata-cyrillic-400-normal/, /source-serif-4-latin-opsz-normal/, /source-serif-4-cyrillic-opsz-normal/]
const preloadFaces = (): Plugin => ({
  name: 'preload-first-faces',
  apply: 'build',
  transformIndexHtml(_html, ctx) {
    const files = Object.keys(ctx.bundle ?? {}).filter(f => f.endsWith('.woff2') && FIRST_FACES.some(r => r.test(f)))
    return files.map(f => ({ tag: 'link', attrs: { rel: 'preload', href: `/${f}`, as: 'font', type: 'font/woff2', crossorigin: '' }, injectTo: 'head' as const }))
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), preloadFaces()],
  build: { target: 'es2022' },
})
