const state = {
  installPrompt: null,
  listenersBound: false,
}

export function isPwaSupported() {
  // #ifdef H5
  return typeof window !== 'undefined' && 'serviceWorker' in navigator
  // #endif

  // #ifndef H5
  return false
  // #endif
}

export function isRunningStandalone() {
  // #ifdef H5
  return Boolean(window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone)
  // #endif

  // #ifndef H5
  return false
  // #endif
}

export function bindPwaEvents(onChange) {
  // #ifdef H5
  if (state.listenersBound || typeof window === 'undefined') {
    onChange?.(Boolean(state.installPrompt))
    return
  }

  const handleBeforeInstallPrompt = (event) => {
    event.preventDefault()
    state.installPrompt = event
    onChange?.(true)
  }

  const handleInstalled = () => {
    state.installPrompt = null
    onChange?.(false)
  }

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
  window.addEventListener('appinstalled', handleInstalled)
  state.listenersBound = true
  onChange?.(Boolean(state.installPrompt))
  // #endif
}

export async function registerPwaServiceWorker() {
  // #ifdef H5
  if (!isPwaSupported() || typeof window === 'undefined') {
    return false
  }

  try {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
    }, { once: true })
    return true
  } catch (error) {
    return false
  }
  // #endif

  // #ifndef H5
  return false
  // #endif
}

export async function triggerPwaInstall() {
  // #ifdef H5
  if (!state.installPrompt) {
    return { ok: false, message: '当前环境还不能直接弹出安装提示' }
  }

  state.installPrompt.prompt()
  const result = await state.installPrompt.userChoice
  state.installPrompt = null

  return {
    ok: result?.outcome === 'accepted',
    message: result?.outcome === 'accepted' ? '已触发安装' : '用户取消安装',
  }
  // #endif

  // #ifndef H5
  return { ok: false, message: '当前平台不支持 PWA 安装' }
  // #endif
}
