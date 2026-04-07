export function getCurrentPlatformLabel() {
  // #ifdef H5
  return 'H5 网页'
  // #endif

  // #ifdef MP-WEIXIN
  return '微信小程序'
  // #endif

  // #ifdef APP-PLUS
  return 'Android / App'
  // #endif

  return '跨端运行'
}
