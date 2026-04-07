<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import BottomNav from '@/components/BottomNav.vue'
import SectionCard from '@/components/SectionCard.vue'
import {
  connectCloudWorkspace,
  getWorkspaceSnapshot,
  pullWorkspaceFromCloud,
  pushWorkspaceToCloud,
  simulateSync,
} from '@/services/workspace'

const workspace = ref(getWorkspaceSnapshot())
const busyAction = ref('')

const cloud = computed(() => workspace.value.sync.cloud)
const cloudReady = computed(() => cloud.value.supported && cloud.value.configured)
const repository = computed(() => workspace.value.sync.repository || {})

onShow(() => {
  workspace.value = getWorkspaceSnapshot()
})

async function runAction(actionKey, handler, successText) {
  busyAction.value = actionKey
  workspace.value = await handler()
  busyAction.value = ''

  if (successText) {
    uni.showToast({ title: successText, icon: 'none' })
  }
}

function isBusy(actionKey) {
  return busyAction.value === actionKey
}
</script>

<template>
  <view class="app-page">
    <view class="hero-panel">
      <view class="page-header">
        <text class="eyebrow">Sync Center</text>
        <view class="page-header__row">
          <view>
            <view class="page-title">同步页应该像控制中心，不该只是状态说明。</view>
            <view class="page-subtitle">
              这一页现在主要做三件事：看健康度、做动作、判断下一步。连接、推送、拉取和错误信息都集中在这里。
            </view>
          </view>
          <text class="tiny-badge">{{ cloud.connected ? 'Connected' : 'Offline First' }}</text>
        </view>
      </view>

      <view class="dashboard-grid">
        <view class="dashboard-card metric-card metric-green">
          <view class="dashboard-card__title">待同步</view>
          <view class="dashboard-card__value">{{ workspace.sync.pendingChanges }}</view>
          <view class="dashboard-card__meta">待推送变更数</view>
        </view>
        <view class="dashboard-card metric-card metric-ink">
          <view class="dashboard-card__title">最近同步</view>
          <view class="dashboard-card__value sync-dashboard-value">{{ workspace.sync.lastSyncAt }}</view>
          <view class="dashboard-card__meta">最近一次状态更新时间</view>
        </view>
        <view class="dashboard-card metric-card metric-rose">
          <view class="dashboard-card__title">云端状态</view>
          <view class="dashboard-card__value">{{ cloud.connected ? '已连' : '未连' }}</view>
          <view class="dashboard-card__meta">{{ cloud.envId || '未配置环境 ID' }}</view>
        </view>
      </view>

      <view class="hero-actions">
        <button
          class="primary-button"
          :disabled="Boolean(busyAction)"
          @click="runAction('connect', connectCloudWorkspace, '已尝试连接 CloudBase')"
        >
          {{ isBusy('connect') ? '连接中...' : '连接 CloudBase' }}
        </button>
        <button
          class="ghost-button"
          :disabled="Boolean(busyAction)"
          @click="runAction('local', simulateSync, '已刷新本地同步状态')"
        >
          {{ isBusy('local') ? '处理中...' : '本地同步' }}
        </button>
      </view>
    </view>

    <view class="info-grid section-stack">
      <SectionCard
        title="执行动作"
        subtitle="先连接，再推送；换设备时拉取。"
        badge="Actions"
      >
        <view class="action-grid">
          <button
            class="ghost-button"
            :disabled="Boolean(busyAction) || !cloudReady"
            @click="runAction('push', pushWorkspaceToCloud, '已尝试推送到云端')"
          >
            {{ isBusy('push') ? '推送中...' : '推送工作区' }}
          </button>
          <button
            class="ghost-button"
            :disabled="Boolean(busyAction) || !cloudReady"
            @click="runAction('pull', pullWorkspaceFromCloud, '已尝试从云端拉取')"
          >
            {{ isBusy('pull') ? '拉取中...' : '拉取工作区' }}
          </button>
        </view>
        <view class="divider" />
        <view class="surface-copy">
          {{ cloudReady
            ? '云环境已经可用，推送和拉取现在都能直接执行。'
            : '当前仍是本地优先模式，先把 CloudBase 环境配置补完整。' }}
        </view>
      </SectionCard>

      <SectionCard
        title="环境详情"
        subtitle="不要猜配置对不对，直接看这一块。"
        badge="Cloud"
      >
        <view class="list-card">
          <view class="meta-row">
            <text>{{ cloud.supported ? '当前平台支持 CloudBase' : '当前平台暂不支持 CloudBase' }}</text>
            <text>{{ cloud.configured ? '环境已配置' : '环境未配置' }}</text>
            <text>{{ cloud.connected ? '连接已建立' : '连接未建立' }}</text>
          </view>
          <view class="divider" />
          <view class="list-subtitle">环境 ID：{{ cloud.envId || '未设置' }}</view>
          <view class="list-subtitle">数据集合：{{ cloud.collection }}</view>
          <view class="list-subtitle">用户 UID：{{ cloud.userId || '未登录' }}</view>
          <view v-if="cloud.lastPushedAt" class="list-subtitle">最近推送：{{ cloud.lastPushedAt }}</view>
          <view v-if="cloud.lastPulledAt" class="list-subtitle">最近拉取：{{ cloud.lastPulledAt }}</view>
          <view v-if="cloud.lastError" class="list-subtitle sync-error">最近错误：{{ cloud.lastError }}</view>
        </view>
      </SectionCard>

      <SectionCard
        title="Repository"
        subtitle="Product storage health, schema version and migration state."
        badge="Schema"
      >
        <view class="list-card">
          <view class="meta-row">
            <text>Schema v{{ repository.schemaVersion || 1 }}</text>
            <text>{{ repository.storageKey || 'legacy-workspace' }}</text>
          </view>
          <view class="divider" />
          <view class="list-subtitle">Tasks: {{ repository.taskCount || 0 }} active / {{ repository.archivedTaskCount || 0 }} archived</view>
          <view class="list-subtitle">Notes: {{ repository.noteCount || 0 }} active / {{ repository.archivedNoteCount || 0 }} archived</view>
          <view class="list-subtitle">Hot boards: {{ repository.hotBoardCount || 0 }}</view>
          <view class="list-subtitle">Updated: {{ repository.updatedAt || workspace.sync.lastSyncAt }}</view>
          <view v-if="repository.migratedFrom" class="list-subtitle">Migrated from: {{ repository.migratedFrom }}</view>
        </view>
      </SectionCard>
    </view>

    <view class="feature-grid section-stack">
      <SectionCard
        title="支持设备"
        subtitle="明确这套同步能力要覆盖哪些端。"
        badge="Targets"
      >
        <view class="chip-row">
          <text v-for="device in workspace.sync.devices" :key="device" class="chip">{{ device }}</text>
        </view>
        <view class="divider" />
        <view class="chip-row">
          <text v-for="item in workspace.sync.stack" :key="item" class="chip">{{ item }}</text>
        </view>
      </SectionCard>

      <SectionCard
        title="接入清单"
        subtitle="真正能大规模使用，靠的是这些底层项补齐。"
        badge="Checklist"
      >
        <view v-for="item in workspace.sync.checklist" :key="item" class="list-card">
          <view class="list-subtitle">{{ item }}</view>
        </view>
      </SectionCard>

      <SectionCard
        title="最近活动"
        subtitle="你最近做过的同步动作都记录在这里。"
        badge="Timeline"
      >
        <view v-for="item in workspace.sync.activity" :key="item.id" class="list-card">
          <view class="list-title">{{ item.label }}</view>
          <view class="meta-row">
            <text>{{ item.at }}</text>
          </view>
        </view>
      </SectionCard>
    </view>

    <BottomNav active="sync" />
  </view>
</template>

<style scoped lang="scss">
.sync-dashboard-value {
  font-size: 28rpx;
  line-height: 1.25;
}

.sync-error {
  color: var(--pf-danger);
}
</style>
