import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createStorageMiddleware } from './server/storage.mjs'

function register(server) {
  server.middlewares.use(createStorageMiddleware({ dir: process.env.MYTHINGS_DIR }))
}
const local = { host: '127.0.0.1', port: 5173, strictPort: true, cors: false }

export default defineConfig({
  plugins: [react(), { name: 'mythings-local', configureServer: register, configurePreviewServer: register }],
  server: local,
  preview: local,
})
