<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import BottomNav from '@/components/BottomNav.vue'
import SectionCard from '@/components/SectionCard.vue'
import {
  getHotBoardsSnapshot,
  getWorkspaceSnapshot,
  refreshHotBoards,
  removeSavedHotItem,
  saveHotItemToNotes,
  updateSavedHotItemStatus,
} from '@/services/workspace'

const state = ref(getHotBoardsSnapshot())
const workspace = ref(getWorkspaceSnapshot())
const loading = ref(false)
const filterKey = ref('all')
const queueFilter = ref('all')

const capability = computed(() => state.value.capability)
const boards = computed(() => {
  if (filterKey.value === 'all') {
    return state.value.boards
  }

  return state.value.boards.filter((board) => board.id === filterKey.value)
})
const heroItems = computed(() => state.value.boards.map((board) => ({
  id: board.id,
  title: board.title,
  topTitle: board.items[0]?.title || '暂无数据',
  mode: board.mode,
})))
const savedHotMap = computed(() =>
  new Map((workspace.value.savedHotItems || []).map((item) => [item.title, item])),
)
const queueItems = computed(() => {
  const list = workspace.value.savedHotItems || []

  if (queueFilter.value === 'all') {
    return list
  }

  return list.filter((item) => item.status === queueFilter.value)
})
const queueSummary = computed(() => ({
  total: (workspace.value.savedHotItems || []).filter((item) => item.status !== 'archived').length,
  reading: (workspace.value.savedHotItems || []).filter((item) => item.status === 'reading').length,
  processed: (workspace.value.savedHotItems || []).filter((item) => item.status === 'processed').length,
}))

onShow(() => {
  state.value = getHotBoardsSnapshot()
  workspace.value = getWorkspaceSnapshot()
})

async function refreshBoards() {
  loading.value = true
  await refreshHotBoards()
  state.value = getHotBoardsSnapshot()
  workspace.value = getWorkspaceSnapshot()
  loading.value = false
  uni.showToast({
    title: capability.value.configured ? '热榜已刷新' : '当前仍使用示例数据',
    icon: 'none',
  })
}

function openItem(item) {
  if (!item.url) {
    uni.showToast({ title: '这条内容暂时没有原文链接', icon: 'none' })
    return
  }

  // #ifdef H5
  window.open(item.url, '_blank', 'noopener')
  // #endif

  // #ifndef H5
  uni.setClipboardData({
    data: item.url,
    success: () => {
      uni.showToast({ title: '原文链接已复制', icon: 'none' })
    },
  })
  // #endif
}

function saveItem(board, item) {
  workspace.value = saveHotItemToNotes(board, item)
  uni.showToast({ title: '已加入内容队列', icon: 'none' })
}

function setQueueStatus(itemId, status) {
  workspace.value = updateSavedHotItemStatus(itemId, status)
  uni.showToast({ title: '状态已更新', icon: 'none' })
}

function removeQueueItem(itemId) {
  workspace.value = removeSavedHotItem(itemId)
  uni.showToast({ title: '已从队列移除', icon: 'none' })
}

function getQueueTone(status) {
  if (status === 'reading') {
    return 'status-pill--open'
  }

  if (status === 'processed') {
    return 'status-pill--done'
  }

  return ''
}

function getQueueLabel(status) {
  if (status === 'reading') {
    return '处理中'
  }

  if (status === 'processed') {
    return '已处理'
  }

  if (status === 'archived') {
    return '已归档'
  }

  return '待阅读'
}
</script>

<template>
  <view class="app-page">
    <view class="hero-panel">
      <view class="page-header">
        <text class="eyebrow">Hot Radar</text>
        <view class="page-header__row">
          <view>
            <view class="page-title">把热榜做成真正的内容入口，而不是一次性浏览。</view>
            <view class="page-subtitle">
              现在这里分成两层：上面看榜单变化，下面把值得跟进的内容放进阅读队列，再决定是处理中、已处理还是移除。
            </view>
          </view>
          <text class="tiny-badge">{{ capability.strategy }}</text>
        </view>
      </view>

      <view class="dashboard-grid">
        <view class="dashboard-card metric-card metric-rose">
          <view class="dashboard-card__title">队列总量</view>
          <view class="dashboard-card__value">{{ queueSummary.total }}</view>
          <view class="dashboard-card__meta">已收藏的热榜内容</view>
        </view>
        <view class="dashboard-card metric-card metric-warm">
          <view class="dashboard-card__title">处理中</view>
          <view class="dashboard-card__value">{{ queueSummary.reading }}</view>
          <view class="dashboard-card__meta">正在跟进的条目</view>
        </view>
        <view class="dashboard-card metric-card metric-green">
          <view class="dashboard-card__title">已处理</view>
          <view class="dashboard-card__value">{{ queueSummary.processed }}</view>
          <view class="dashboard-card__meta">已经完成沉淀的条目</view>
        </view>
      </view>

      <view class="feature-grid hot-hero-grid">
        <view v-for="item in heroItems" :key="item.id" class="surface-panel surface-panel--dark hot-hero-card">
          <view class="dashboard-card__title">{{ item.title }}</view>
          <view class="surface-copy hot-hero-card__copy">{{ item.topTitle }}</view>
          <view class="meta-row">
            <text>{{ item.mode === 'live' ? '真实数据' : '示例数据' }}</text>
          </view>
        </view>
      </view>

      <view class="hero-actions">
        <button class="primary-button" :disabled="loading" @click="refreshBoards">
          {{ loading ? '刷新中...' : '刷新热榜' }}
        </button>
        <button class="ghost-button" @click="filterKey = 'all'">查看全部来源</button>
      </view>
    </view>

    <view class="info-grid section-stack">
      <SectionCard
        title="接口策略"
        :subtitle="capability.reason"
        badge="Source"
      >
        <view class="list-card">
          <view class="list-title">当前模式</view>
          <view class="meta-row">
            <text>{{ capability.cloudFunctionReady ? '优先走云函数代理' : '云函数未启用' }}</text>
            <text>{{ capability.directReady ? '支持前端兜底' : '前端兜底未配置' }}</text>
            <text>每榜 {{ capability.limit }} 条</text>
          </view>
        </view>
      </SectionCard>

      <SectionCard
        title="来源切换"
        subtitle="想盯某个平台时，直接把列表切过去。"
        badge="Filter"
      >
        <view class="filter-row">
          <text class="filter-chip" :class="{ 'filter-chip--active': filterKey === 'all' }" @click="filterKey = 'all'">全部</text>
          <text
            v-for="board in state.boards"
            :key="board.id"
            class="filter-chip"
            :class="{ 'filter-chip--active': filterKey === board.id }"
            @click="filterKey = board.id"
          >
            {{ board.title }}
          </text>
        </view>
      </SectionCard>
    </view>

    <SectionCard
      title="内容队列"
      subtitle="你收藏过的热点都会落到这里，后面能继续跟进，不会一刷新就消失。"
      badge="Queue"
    >
      <view class="filter-row">
        <text class="filter-chip" :class="{ 'filter-chip--active': queueFilter === 'all' }" @click="queueFilter = 'all'">全部</text>
        <text class="filter-chip" :class="{ 'filter-chip--active': queueFilter === 'saved' }" @click="queueFilter = 'saved'">待阅读</text>
        <text class="filter-chip" :class="{ 'filter-chip--active': queueFilter === 'reading' }" @click="queueFilter = 'reading'">处理中</text>
        <text class="filter-chip" :class="{ 'filter-chip--active': queueFilter === 'processed' }" @click="queueFilter = 'processed'">已处理</text>
      </view>

      <view v-if="queueItems.length" class="feature-grid hot-queue-grid">
        <view v-for="item in queueItems" :key="item.id" class="list-card hot-queue-card">
          <view class="hot-queue-card__head">
            <view>
              <view class="list-title">{{ item.title }}</view>
              <view class="meta-row">
                <text>{{ item.boardTitle }}</text>
                <text v-if="item.heat">{{ item.heat }}</text>
              </view>
            </view>
            <text class="status-pill" :class="getQueueTone(item.status)">{{ getQueueLabel(item.status) }}</text>
          </view>
          <view class="list-subtitle">{{ item.digest || '这条内容还没有摘要。' }}</view>
          <view class="meta-row">
            <text>保存于 {{ item.savedAt }}</text>
            <text v-if="item.noteTitle">笔记：{{ item.noteTitle }}</text>
          </view>
          <view class="action-grid hot-queue-card__actions">
            <button class="ghost-button" @click="setQueueStatus(item.id, 'saved')">待阅读</button>
            <button class="ghost-button" @click="setQueueStatus(item.id, 'reading')">处理中</button>
            <button class="ghost-button" @click="setQueueStatus(item.id, 'processed')">已处理</button>
            <button class="danger-button" @click="removeQueueItem(item.id)">移除</button>
          </view>
        </view>
      </view>
      <view v-else class="empty-state">
        <view class="empty-state__title">内容队列还是空的</view>
        <view class="empty-state__text">从下面任意榜单里收藏内容后，这里会开始像产品一样工作。</view>
      </view>
    </SectionCard>

    <SectionCard
      title="榜单详情"
      subtitle="先发现，再加入队列，再沉淀成笔记。"
      badge="Boards"
    >
      <view class="feature-grid hot-board-grid">
        <view v-for="board in boards" :key="board.id" class="lane hot-lane">
          <view class="lane__header">
            <view>
              <view class="lane__title">{{ board.title }}</view>
              <view class="lane__count">{{ board.updatedAt }}</view>
            </view>
            <text class="status-pill" :class="board.mode === 'live' ? 'status-pill--done' : 'status-pill--open'">
              {{ board.mode === 'live' ? 'LIVE' : 'MOCK' }}
            </text>
          </view>

          <view class="surface-copy hot-lane__desc">{{ board.statusNote }}</view>

          <view v-for="item in board.items" :key="`${board.id}-${item.rank}-${item.title}`" class="list-card hot-rank">
            <view class="hot-rank__head">
              <text class="hot-rank__index">{{ item.rank }}</text>
              <view class="hot-rank__body">
                <view class="list-title hot-rank__title">{{ item.title }}</view>
                <view class="meta-row">
                  <text v-if="item.heat">{{ item.heat }}</text>
                  <text v-if="item.digest">{{ item.digest }}</text>
                </view>
                <view v-if="savedHotMap.get(item.title)" class="meta-row">
                  <text>队列状态：{{ getQueueLabel(savedHotMap.get(item.title).status) }}</text>
                </view>
              </view>
            </view>
            <view class="action-grid hot-rank__actions">
              <button class="ghost-button hot-rank__button" @click="openItem(item)">
                {{ item.url ? '打开原文' : '暂无链接' }}
              </button>
              <button
                class="ghost-button hot-rank__button"
                :class="{ 'hot-rank__button--saved': Boolean(savedHotMap.get(item.title)) }"
                @click="saveItem(board, item)"
              >
                {{ savedHotMap.get(item.title) ? '已加入队列' : '加入队列并生成笔记' }}
              </button>
            </view>
          </view>
        </view>
      </view>
    </SectionCard>

    <BottomNav active="hot" />
  </view>
</template>

<style scoped lang="scss">
.hot-hero-grid {
  margin-top: 0;
}

.hot-hero-card__copy {
  margin-top: 12rpx;
}

.hot-board-grid,
.hot-queue-grid {
  margin-top: 18rpx;
}

.hot-lane__desc {
  margin-bottom: 16rpx;
}

.hot-rank + .hot-rank {
  margin-top: 14rpx;
}

.hot-rank__head,
.hot-queue-card__head {
  display: flex;
  gap: 18rpx;
  align-items: flex-start;
  justify-content: space-between;
}

.hot-rank__index {
  width: 38rpx;
  color: var(--pf-primary);
  font-size: 32rpx;
  font-weight: 800;
}

.hot-rank__body {
  min-width: 0;
  flex: 1;
}

.hot-rank__title {
  font-size: 28rpx;
}

.hot-rank__button {
  margin-top: 16rpx;
}

.hot-rank__actions,
.hot-queue-card__actions {
  margin-top: 16rpx;
}

.hot-rank__button--saved {
  background: rgba(41, 116, 91, 0.12);
  color: var(--pf-success);
}

.hot-queue-card {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

@media screen and (min-width: 960px) {
  .hot-queue-card__actions {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
