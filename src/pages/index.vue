<script setup>
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import BottomNav from '@/components/BottomNav.vue'
import SectionCard from '@/components/SectionCard.vue'
import { bindPwaEvents, isPwaSupported, isRunningStandalone, triggerPwaInstall } from '@/services/pwa'
import { getWorkspaceSnapshot, simulateSync } from '@/services/workspace'
import { getCurrentPlatformLabel } from '@/utils/platform'

const workspace = ref(getWorkspaceSnapshot())
const platformLabel = getCurrentPlatformLabel()
const pwaAvailable = ref(false)
const pwaSupported = ref(isPwaSupported())
const pwaStandalone = ref(isRunningStandalone())

const todayLabel = formatToday()
const todayKey = formatIsoDate(new Date())
const openTasks = computed(() => workspace.value.tasks.filter((item) => !item.done && !item.archived))
const urgentTasks = computed(() => openTasks.value.filter((item) => item.priority === 'P0').slice(0, 3))
const nextTasks = computed(() => openTasks.value.slice(0, 5))
const todayReminders = computed(() =>
  openTasks.value
    .filter((item) => item.remindAt && item.remindAt.startsWith(todayKey))
    .slice(0, 4),
)
const nextReminder = computed(() => todayReminders.value[0] || openTasks.value.find((item) => item.remindAt) || null)
const recentNotes = computed(() => workspace.value.notes.filter((item) => !item.archived).slice(0, 3))
const recentActivity = computed(() => workspace.value.sync.activity.slice(0, 5))
const boardPreview = computed(() => workspace.value.hotBoards.map((board) => ({
  id: board.id,
  title: board.title,
  mode: board.mode,
  updatedAt: board.updatedAt,
  topItem: board.items[0],
})))
const doneRate = computed(() => {
  const total = workspace.value.tasks.length
  const done = workspace.value.tasks.filter((item) => item.done).length
  return total ? `${Math.round((done / total) * 100)}%` : '0%'
})

onShow(() => {
  workspace.value = getWorkspaceSnapshot()
  pwaStandalone.value = isRunningStandalone()
})
onMounted(() => {
  bindPwaEvents((available) => {
    pwaAvailable.value = available
  })
})

function formatToday() {
  const date = new Date()
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`
}

function formatIsoDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function openPage(url) {
  uni.reLaunch({ url })
}

function syncNow() {
  workspace.value = simulateSync()
  uni.showToast({ title: '同步状态已刷新', icon: 'none' })
}

async function installApp() {
  const result = await triggerPwaInstall()
  uni.showToast({ title: result.message, icon: 'none' })
}
</script>

<template>
  <view class="app-page">
    <view class="hero-panel">
      <view class="page-header">
        <text class="eyebrow">PlanFlow / {{ platformLabel }}</text>
        <view class="page-header__row">
          <view>
            <view class="page-title">把今天真正要推进的事，压缩到一个清晰工作台里。</view>
            <view class="page-subtitle">
              你要看的不是“产品介绍”，而是今天要做什么、哪些内容要记、热榜有没有变化、同步是不是正常。这一页现在就是这个入口。
            </view>
          </view>
          <text class="tiny-badge">{{ todayLabel }}</text>
        </view>
      </view>

      <view class="dashboard-grid">
        <view class="surface-panel surface-panel--dark">
          <view class="dashboard-card__title">今日主线</view>
          <view class="dashboard-card__value">{{ openTasks.length }}</view>
          <view class="dashboard-card__meta">项未完成任务，完成率 {{ doneRate }}</view>
          <view class="divider" />
          <view class="surface-copy">
            {{ workspace.sync.cloud.connected ? '云端已接通，当前状态可跨设备继续。' : '当前仍以本地优先，建议在同步页确认云端连接。' }}
          </view>
        </view>

        <view class="dashboard-card metric-card metric-warm">
          <view class="dashboard-card__title">高优先级</view>
          <view class="dashboard-card__value">{{ urgentTasks.length }}</view>
          <view class="dashboard-card__meta">P0 任务需要优先处理</view>
        </view>

        <view class="dashboard-card metric-card metric-ink">
          <view class="dashboard-card__title">待同步</view>
          <view class="dashboard-card__value">{{ workspace.sync.pendingChanges }}</view>
          <view class="dashboard-card__meta">{{ workspace.sync.lastSyncAt }}</view>
        </view>

        <view class="dashboard-card metric-card metric-green">
          <view class="dashboard-card__title">今日提醒</view>
          <view class="dashboard-card__value">{{ todayReminders.length }}</view>
          <view class="dashboard-card__meta">{{ nextReminder ? nextReminder.remindAt : '今天暂时没有提醒' }}</view>
        </view>
      </view>

      <view class="hero-actions">
        <button class="primary-button" @click="openPage('/pages/planner')">打开计划台</button>
        <button class="ghost-button" @click="openPage('/pages/notes')">继续写笔记</button>
      </view>
    </view>

    <SectionCard
      v-if="pwaSupported && !pwaStandalone"
      title="手机安装"
      subtitle="把网页加到桌面后，打开速度和使用手感都会更接近 App。"
      badge="PWA"
    >
      <view class="info-grid home-install">
        <view class="list-card">
          <view class="list-title">{{ pwaAvailable ? '当前浏览器支持一键安装' : '当前浏览器暂不支持一键弹窗' }}</view>
          <view class="list-subtitle">
            {{ pwaAvailable
              ? '点击右侧按钮即可触发安装。'
              : '如果是微信或部分浏览器，请使用“添加到主屏幕”或“加入桌面”。' }}
          </view>
        </view>
        <view class="field-stack">
          <button class="primary-button" :disabled="!pwaAvailable" @click="installApp">安装到桌面</button>
          <button class="ghost-button" @click="openPage('/pages/sync')">先检查同步状态</button>
        </view>
      </view>
    </SectionCard>

    <view class="feature-grid section-stack">
      <view
        v-for="metric in workspace.stats"
        :key="metric.label"
        class="metric-card"
        :class="metric.tone"
      >
        <view class="metric-label">{{ metric.label }}</view>
        <view class="metric-value">{{ metric.value }}</view>
        <view class="metric-detail">{{ metric.detail }}</view>
      </view>
    </view>

    <view class="info-grid section-stack">
      <SectionCard
        title="现在就做"
        subtitle="把今天最重要的工作先排到上面，不需要翻来翻去。"
        badge="Focus"
      >
        <view v-if="nextTasks.length">
          <view v-for="task in nextTasks" :key="task.id" class="list-card home-task">
            <view class="home-task__head">
              <view class="list-title">{{ task.title }}</view>
              <text class="status-pill" :class="task.done ? 'status-pill--done' : 'status-pill--open'">
                {{ task.done ? '已完成' : task.priority }}
              </text>
            </view>
            <view class="meta-row">
              <text>{{ task.area }}</text>
              <text>{{ task.due }}</text>
              <text>{{ task.done ? '已完成' : '待推进' }}</text>
            </view>
          </view>
        </view>
        <view v-else class="empty-state">
          <view class="empty-state__title">当前没有待办</view>
          <view class="empty-state__text">去计划页补录任务，首页会自动显示。</view>
        </view>
      </SectionCard>

      <SectionCard
        title="今日提醒"
        subtitle="提醒字段已经接回首页，今天要到点处理的任务会先浮上来。"
        badge="Today"
      >
        <view v-if="todayReminders.length">
          <view v-for="task in todayReminders" :key="task.id" class="list-card home-task">
            <view class="home-task__head">
              <view class="list-title">{{ task.title }}</view>
              <text class="status-pill status-pill--open">{{ task.priority }}</text>
            </view>
            <view class="meta-row">
              <text>{{ task.area }}</text>
              <text>{{ task.remindAt }}</text>
            </view>
          </view>
        </view>
        <view v-else class="empty-state">
          <view class="empty-state__title">今天没有到点提醒</view>
          <view class="empty-state__text">去计划页给任务补上提醒时间，首页会自动汇总。</view>
        </view>
      </SectionCard>

      <SectionCard
        title="快速入口"
        subtitle="高频动作直接放首页，不再藏在二级页面里。"
        badge="Actions"
      >
        <view class="field-stack">
          <button class="primary-button" @click="syncNow">刷新同步状态</button>
          <button class="ghost-button" @click="openPage('/pages/hot')">查看热榜</button>
          <button class="ghost-button" @click="openPage('/pages/sync')">进入同步中心</button>
        </view>
        <view class="divider" />
        <view class="chip-row">
          <text v-for="item in workspace.focusBlocks" :key="item" class="chip">{{ item }}</text>
        </view>
      </SectionCard>
    </view>

    <view class="lane-grid section-stack">
      <SectionCard
        title="最近笔记"
        subtitle="最新内容放在手边，避免记录和执行脱节。"
        badge="Notes"
      >
        <view v-for="note in recentNotes" :key="note.id" class="list-card">
          <view class="list-title">{{ note.title }}</view>
          <view class="list-subtitle">{{ note.excerpt }}</view>
          <view class="meta-row">
            <text>{{ note.updatedAt }}</text>
            <text v-if="note.pinned">置顶</text>
          </view>
        </view>
      </SectionCard>

      <SectionCard
        title="热榜快照"
        subtitle="每个来源只看最重要的一条，判断要不要深入。"
        badge="Radar"
      >
        <view v-for="board in boardPreview" :key="board.id" class="list-card">
          <view class="home-task__head">
            <view class="list-title">{{ board.title }}</view>
            <text class="status-pill" :class="board.mode === 'live' ? 'status-pill--done' : 'status-pill--open'">
              {{ board.mode === 'live' ? 'LIVE' : 'MOCK' }}
            </text>
          </view>
          <view class="meta-row">
            <text>{{ board.updatedAt }}</text>
          </view>
          <view v-if="board.topItem" class="list-subtitle home-preview">TOP1：{{ board.topItem.title }}</view>
        </view>
      </SectionCard>

      <SectionCard
        title="最近动作"
        subtitle="同步、任务、笔记和热榜更新都追到这里。"
        badge="Timeline"
      >
        <view v-for="item in recentActivity" :key="item.id" class="list-card">
          <view class="list-title">{{ item.label }}</view>
          <view class="meta-row">
            <text>{{ item.at }}</text>
          </view>
        </view>
      </SectionCard>
    </view>

    <BottomNav active="home" />
  </view>
</template>

<style scoped lang="scss">
.home-install {
  margin-top: 0;
}

.home-task + .home-task {
  margin-top: 16rpx;
}

.home-task__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
}

.home-preview {
  margin-top: 14rpx;
}
</style>
