<script setup>
defineProps({
  title: {
    type: String,
    default: '',
  },
  subtitle: {
    type: String,
    default: '',
  },
  badge: {
    type: String,
    default: '',
  },
})
</script>

<template>
  <view class="section-card card-shell">
    <view class="section-card__header">
      <view>
        <view class="section-card__title">{{ title }}</view>
        <view v-if="subtitle" class="section-card__subtitle">{{ subtitle }}</view>
      </view>
      <view v-if="badge" class="section-card__badge">{{ badge }}</view>
    </view>
    <slot />
  </view>
</template>

<style scoped lang="scss">
.card-shell {
  padding: 28rpx;
}

.section-card__header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 18rpx;
}

.section-card__title {
  font-size: 34rpx;
  font-weight: 800;
}

.section-card__subtitle {
  margin-top: 10rpx;
  color: var(--pf-ink-soft);
  font-size: 24rpx;
  line-height: 1.55;
}

.section-card__badge {
  padding: 10rpx 16rpx;
  border-radius: 999rpx;
  background: rgba(30, 111, 99, 0.12);
  color: var(--pf-secondary);
  font-size: 22rpx;
  font-weight: 700;
  white-space: nowrap;
}
</style>
