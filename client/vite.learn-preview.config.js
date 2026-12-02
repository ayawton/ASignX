import { defineConfig, mergeConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import base from './vite.config.js'

export default mergeConfig(base, defineConfig({
  // Shared dropdowns import the video component. Keep its auth dependency inert
  // so the prototype cannot restore/refresh an actual Supabase browser session.
  resolve: {
    alias: [{ find: /^\.\.\/auth$/, replacement: fileURLToPath(new URL('./src/preview/mediaAdapter.js', import.meta.url)) }],
  },
  build: {
    outDir: 'dist-learn-preview',
    rollupOptions: { input: fileURLToPath(new URL('./learn-preview.html', import.meta.url)) },
  },
}))
