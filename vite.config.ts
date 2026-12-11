import { defineConfig, type Plugin } from 'vite'
import preact from '@preact/preset-vite'

function inlineCss(): Plugin {
  return {
    name: 'inline-css',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html
        for (const [file, chunk] of Object.entries(ctx.bundle)) {
          if (chunk.type !== 'asset' || !file.endsWith('.css')) continue
          const tag = new RegExp(`<link[^>]*href="/${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`)
          if (!tag.test(html)) continue
          html = html.replace(tag, () => `<style>${String(chunk.source)}</style>`)
          delete ctx.bundle[file]
        }
        return html
      },
    },
  }
}

export default defineConfig({
  plugins: [preact(), inlineCss()],
  server: { port: 5182 },
  build: {
    target: 'es2022',
    modulePreload: { polyfill: false },
    reportCompressedSize: true,
  },
})
