<script setup>
import { onLaunch } from '@dcloudio/uni-app'
import { ensureWorkspace } from '@/services/storage'

onLaunch(() => {
  ensureWorkspace()
})
</script>

<style lang="scss">
:root {
  --pf-bg: #f5efe3;
  --pf-bg-deep: #e9dfcf;
  --pf-surface: rgba(255, 251, 245, 0.9);
  --pf-surface-strong: #fffdfa;
  --pf-surface-dark: #1f2937;
  --pf-ink: #1b2330;
  --pf-ink-soft: #637081;
  --pf-line: rgba(39, 49, 63, 0.11);
  --pf-line-strong: rgba(39, 49, 63, 0.18);
  --pf-primary: #bc5d32;
  --pf-primary-strong: #9f441d;
  --pf-secondary: #145f62;
  --pf-accent: #e2ab57;
  --pf-danger: #c04f46;
  --pf-success: #29745b;
  --pf-shadow: 0 20rpx 60rpx rgba(27, 35, 48, 0.08);
  --pf-shadow-strong: 0 34rpx 92rpx rgba(27, 35, 48, 0.14);
}

page {
  background:
    radial-gradient(circle at top left, rgba(226, 171, 87, 0.28), transparent 24%),
    radial-gradient(circle at top right, rgba(20, 95, 98, 0.16), transparent 26%),
    linear-gradient(180deg, #fbf6ee 0%, var(--pf-bg) 44%, var(--pf-bg-deep) 100%);
  color: var(--pf-ink);
  font-family: "Avenir Next", "PingFang SC", "Microsoft YaHei", sans-serif;
}

view,
text,
button,
input,
textarea {
  box-sizing: border-box;
}

button::after {
  border: 0;
}

.app-page {
  min-height: 100vh;
  padding: 26rpx 24rpx 190rpx;
}

.hero-panel,
.section-card,
.list-card,
.board-card,
.form-shell,
.dashboard-card,
.lane,
.surface-panel {
  background: var(--pf-surface);
  border: 1rpx solid var(--pf-line);
  border-radius: 30rpx;
  box-shadow: var(--pf-shadow);
  backdrop-filter: blur(16rpx);
}

.hero-panel {
  position: relative;
  overflow: hidden;
  padding: 30rpx;
  box-shadow: var(--pf-shadow-strong);
}

.hero-panel::after {
  content: "";
  position: absolute;
  top: -110rpx;
  right: -70rpx;
  width: 300rpx;
  height: 300rpx;
  border-radius: 50%;
  background: rgba(188, 93, 50, 0.1);
}

.hero-panel::before {
  content: "";
  position: absolute;
  inset: auto auto -90rpx -80rpx;
  width: 240rpx;
  height: 240rpx;
  border-radius: 50%;
  background: rgba(20, 95, 98, 0.08);
}

.page-header {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 18rpx;
  margin-bottom: 20rpx;
}

.page-header__row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
}

.page-title {
  font-size: 54rpx;
  line-height: 1.1;
  font-weight: 800;
  letter-spacing: -1rpx;
}

.page-subtitle {
  max-width: 960rpx;
  color: var(--pf-ink-soft);
  font-size: 26rpx;
  line-height: 1.65;
}

.eyebrow,
.tiny-badge,
.status-pill {
  display: inline-flex;
  align-items: center;
  min-height: 52rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  font-weight: 700;
}

.eyebrow {
  padding: 0 18rpx;
  background: rgba(20, 95, 98, 0.12);
  color: var(--pf-secondary);
  letter-spacing: 2rpx;
}

.tiny-badge {
  padding: 0 16rpx;
  background: rgba(188, 93, 50, 0.12);
  color: var(--pf-primary);
}

.hero-actions,
.toolbar-row,
.field-row,
.split-grid,
.summary-grid,
.action-grid,
.dashboard-grid,
.lane-grid,
.feature-grid,
.info-grid {
  display: grid;
  gap: 18rpx;
}

.hero-actions,
.toolbar-row,
.action-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.field-row,
.split-grid,
.summary-grid,
.dashboard-grid,
.lane-grid,
.feature-grid,
.info-grid {
  grid-template-columns: 1fr;
}

.chip-row,
.meta-row,
.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.chip,
.filter-chip,
.inline-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 54rpx;
  padding: 0 18rpx;
  border-radius: 999rpx;
  border: 1rpx solid rgba(39, 49, 63, 0.08);
  background: rgba(255, 255, 255, 0.72);
  color: var(--pf-ink-soft);
  font-size: 22rpx;
}

.filter-chip--active {
  background: rgba(188, 93, 50, 0.14);
  border-color: rgba(188, 93, 50, 0.18);
  color: var(--pf-primary);
  font-weight: 700;
}

.inline-tag {
  background: rgba(20, 95, 98, 0.12);
  color: var(--pf-secondary);
}

.section-stack {
  display: flex;
  flex-direction: column;
  gap: 22rpx;
  margin-top: 22rpx;
}

.section-card {
  padding: 28rpx;
}

.list-card,
.dashboard-card,
.surface-panel {
  padding: 24rpx;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
  margin-top: 22rpx;
}

.metric-card,
.stat-tile {
  padding: 24rpx;
  border-radius: 26rpx;
  background: rgba(255, 255, 255, 0.78);
  border: 1rpx solid rgba(39, 49, 63, 0.08);
}

.metric-label,
.section-kicker {
  color: var(--pf-ink-soft);
  font-size: 22rpx;
}

.metric-value {
  margin-top: 14rpx;
  font-size: 40rpx;
  font-weight: 800;
}

.metric-detail {
  margin-top: 8rpx;
  color: var(--pf-ink-soft);
  font-size: 22rpx;
  line-height: 1.5;
}

.metric-warm {
  background: linear-gradient(180deg, rgba(226, 171, 87, 0.2), rgba(255, 255, 255, 0.78));
}

.metric-green {
  background: linear-gradient(180deg, rgba(41, 116, 91, 0.15), rgba(255, 255, 255, 0.78));
}

.metric-ink {
  background: linear-gradient(180deg, rgba(27, 35, 48, 0.08), rgba(255, 255, 255, 0.78));
}

.metric-rose {
  background: linear-gradient(180deg, rgba(188, 93, 50, 0.15), rgba(255, 255, 255, 0.78));
}

.list-title {
  font-size: 30rpx;
  font-weight: 700;
  line-height: 1.42;
}

.list-subtitle,
.section-caption,
.empty-state__text,
.surface-copy {
  color: var(--pf-ink-soft);
  font-size: 24rpx;
  line-height: 1.58;
}

.meta-row {
  margin-top: 14rpx;
  color: var(--pf-ink-soft);
  font-size: 22rpx;
}

.divider {
  height: 1rpx;
  margin: 22rpx 0;
  background: rgba(39, 49, 63, 0.08);
}

.form-shell {
  padding: 26rpx;
}

.field-stack {
  display: flex;
  flex-direction: column;
  gap: 18rpx;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
}

.field-label {
  color: var(--pf-ink-soft);
  font-size: 22rpx;
  font-weight: 700;
}

.text-input,
.text-area {
  width: 100%;
  border-radius: 22rpx;
  border: 1rpx solid rgba(39, 49, 63, 0.1);
  background: rgba(255, 255, 255, 0.82);
  color: var(--pf-ink);
  font-size: 26rpx;
}

.text-input {
  height: 88rpx;
  padding: 0 24rpx;
}

.text-area {
  min-height: 196rpx;
  padding: 20rpx 24rpx;
}

.primary-button,
.ghost-button,
.danger-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-width: 0;
  height: 82rpx;
  padding: 0 26rpx;
  border-radius: 22rpx;
  font-size: 26rpx;
  font-weight: 700;
}

.primary-button {
  background: linear-gradient(135deg, var(--pf-primary), #e68b3d);
  color: #fff;
}

.ghost-button {
  background: rgba(255, 255, 255, 0.7);
  border: 1rpx solid rgba(39, 49, 63, 0.1);
  color: var(--pf-ink);
}

.danger-button {
  background: rgba(192, 79, 70, 0.12);
  color: var(--pf-danger);
}

.status-pill {
  padding: 0 16rpx;
}

.status-pill--open {
  background: rgba(188, 93, 50, 0.12);
  color: var(--pf-primary);
}

.status-pill--done {
  background: rgba(41, 116, 91, 0.12);
  color: var(--pf-success);
}

.surface-panel--dark {
  background: rgba(31, 41, 55, 0.94);
  border-color: rgba(255, 255, 255, 0.08);
  color: #fff;
}

.surface-panel--dark .surface-copy,
.surface-panel--dark .meta-row,
.surface-panel--dark .metric-label,
.surface-panel--dark .metric-detail {
  color: rgba(255, 255, 255, 0.68);
}

.empty-state {
  padding: 34rpx 24rpx;
  border-radius: 24rpx;
  background: rgba(255, 255, 255, 0.58);
  border: 1rpx dashed rgba(39, 49, 63, 0.12);
}

.empty-state__title {
  font-size: 28rpx;
  font-weight: 700;
}

.lane {
  padding: 22rpx;
}

.lane__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 14rpx;
}

.lane__title {
  font-size: 28rpx;
  font-weight: 800;
}

.lane__count {
  color: var(--pf-ink-soft);
  font-size: 22rpx;
}

.dashboard-card__title {
  font-size: 28rpx;
  font-weight: 800;
}

.dashboard-card__value {
  margin-top: 12rpx;
  font-size: 46rpx;
  font-weight: 800;
  line-height: 1;
}

.dashboard-card__meta {
  margin-top: 10rpx;
  color: var(--pf-ink-soft);
  font-size: 22rpx;
}

.desktop-only {
  display: none;
}

@media screen and (min-width: 960px) {
  .app-page {
    max-width: 1380px;
    margin: 0 auto;
    padding: 32rpx 34rpx 42rpx 204rpx;
  }

  .page-title {
    max-width: 920rpx;
    font-size: 58rpx;
  }

  .metric-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .split-grid,
  .info-grid {
    grid-template-columns: 1.15fr 0.85fr;
  }

  .dashboard-grid {
    grid-template-columns: 1.3fr 1fr 1fr;
  }

  .feature-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .lane-grid {
    grid-template-columns: 1.05fr 1.05fr 0.9fr;
  }

  .field-row {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .desktop-only {
    display: block;
  }
}
</style>
