<script setup>
const props = defineProps({
  active: {
    type: String,
    default: 'home',
  },
})

const tabs = [
  { key: 'home', label: '概览', hint: '总览', path: '/pages/index' },
  { key: 'planner', label: '计划', hint: '任务', path: '/pages/planner' },
  { key: 'notes', label: '笔记', hint: '内容', path: '/pages/notes' },
  { key: 'hot', label: '热榜', hint: '热点', path: '/pages/hot' },
  { key: 'sync', label: '同步', hint: '云端', path: '/pages/sync' },
  { key: 'settings', label: '设置', hint: '数据', path: '/pages/settings' },
]

function jump(path, key) {
  if (key === props.active) {
    return
  }

  uni.reLaunch({ url: path })
}
</script>

<template>
  <view class="bottom-nav">
    <view
      v-for="tab in tabs"
      :key="tab.key"
      class="bottom-nav__item"
      :class="{ 'bottom-nav__item--active': tab.key === active }"
      @click="jump(tab.path, tab.key)"
    >
      <view class="bottom-nav__dot" />
      <text class="bottom-nav__label">{{ tab.label }}</text>
      <text class="bottom-nav__hint">{{ tab.hint }}</text>
    </view>
  </view>
</template>

<style scoped lang="scss">
.bottom-nav {
  position: fixed;
  left: 24rpx;
  right: 24rpx;
  bottom: calc(22rpx + env(safe-area-inset-bottom));
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 10rpx;
  padding: 16rpx;
  border-radius: 30rpx;
  background: rgba(28, 34, 45, 0.94);
  box-shadow: 0 22rpx 54rpx rgba(17, 23, 33, 0.28);
  z-index: 30;
}

.bottom-nav__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6rpx;
  padding: 14rpx 6rpx;
  border-radius: 22rpx;
  color: rgba(255, 255, 255, 0.72);
}

.bottom-nav__item--active {
  background: linear-gradient(135deg, rgba(200, 94, 52, 0.96), rgba(235, 177, 92, 0.92));
  color: #fff;
}

.bottom-nav__dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: currentColor;
}

.bottom-nav__label {
  font-size: 20rpx;
  font-weight: 700;
}

.bottom-nav__hint {
  font-size: 17rpx;
  opacity: 0.76;
}

@media screen and (min-width: 960px) {
  .bottom-nav {
    top: 28rpx;
    bottom: 28rpx;
    left: max(24rpx, calc(50% - 620px));
    right: auto;
    width: 142rpx;
    grid-template-columns: 1fr;
    align-content: flex-start;
    padding: 18rpx 14rpx;
    border-radius: 34rpx;
  }

  .bottom-nav__item {
    align-items: flex-start;
    gap: 8rpx;
    padding: 18rpx 16rpx;
  }

  .bottom-nav__dot {
    width: 16rpx;
    height: 16rpx;
  }

  .bottom-nav__label {
    font-size: 22rpx;
  }

  .bottom-nav__hint {
    font-size: 18rpx;
  }
}
</style>
