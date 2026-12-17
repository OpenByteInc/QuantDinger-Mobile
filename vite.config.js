import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { localePacks } from './scripts/locale-packs.mjs'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { VantResolver } from '@vant/auto-import-resolver'
import { readFileSync } from 'node:fs'
import { globalAgent as httpsAgent } from 'node:https'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkgVersion = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8')).version
const appVersion = process.env.APP_VERSION || process.env.GIT_TAG || pkgVersion

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '')
  const apiTarget =
    process.env.VITE_DEV_API_TARGET ||
    process.env.BACKEND_URL ||
    env.VITE_DEV_API_TARGET ||
    env.BACKEND_URL ||
    'http://127.0.0.1:5000'

  return {
    worker: { format: 'es' },
    define: {
      __APP_VERSION__: JSON.stringify(appVersion)
    },
    plugins: [
      localePacks(),
      vue(),
      AutoImport({
        resolvers: [VantResolver()],
        imports: ['vue', 'vue-router', 'pinia'],
        dts: true
      }),
      Components({
        resolvers: [VantResolver()]
      })
    ],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src')
      }
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      proxy: {
        '^/api/indicator/chart-stream$': {
          target: env.VITE_CHART_STREAM_PROXY || 'http://127.0.0.1:8889',
          ws: true,
          changeOrigin: true
        },
        '/api': {
          target: apiTarget,
          agent: apiTarget.startsWith('https:') ? httpsAgent : undefined,
          changeOrigin: true
        }
      }
    },
    build: {
      outDir: 'dist',
      assetsDir: 'assets',
      rollupOptions: {
        output: {
          manualChunks: {
            'vue-vendor': ['vue', 'vue-router', 'pinia', 'vue-i18n'],
            'dinger-three': ['three'],
            'vant-vendor': ['vant'],
            'capacitor-vendor': [
              '@capacitor/core',
              '@capacitor/app',
              '@capacitor/browser',
              '@capacitor/keyboard',
              '@capacitor/splash-screen',
              '@capacitor/status-bar'
            ]
          }
        }
      }
    }
  }
})
