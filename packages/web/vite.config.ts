import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { readableConfig } from '@pollium/readable-react/app/vite'

export default defineConfig(({ mode }) => readableConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss()
  ],
  server: {
    host: '0.0.0.0'
  },
  build: {
    // The public landing builds apart from the dashboard, which is what a self-hosted Quantum serves.
    outDir: mode === 'landing' ? 'dist-landing' : 'dist'
  },
  test: {
    setupFiles: ['./src/shared/tests/setup.ts']
  }
}, { api: process.env.VITE_DEV_API ?? 'http://localhost:7080' }))
