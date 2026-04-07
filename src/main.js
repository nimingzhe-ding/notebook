import { createSSRApp } from 'vue'
import App from './App.vue'
import { registerPwaServiceWorker } from '@/services/pwa'

// #ifdef H5
registerPwaServiceWorker()
// #endif

export function createApp() {
  const app = createSSRApp(App)
  return {
    app,
  }
}
