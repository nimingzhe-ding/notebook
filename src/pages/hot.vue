<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import BottomNav from '@/components/BottomNav.vue'
import SectionCard from '@/components/SectionCard.vue'
import { getHotBoardsSnapshot, getWorkspaceSnapshot, refreshHotBoards, saveHotItemToNotes } from '@/services/workspace'

const state = ref(getHotBoardsSnapshot())
const workspace = ref(getWorkspaceSnapshot())
const loading = ref(false)
const filterKey = ref('all')

const capability = computed(() => state.value.capability)
const savedHotTitles = computed(() =>
  new Set(
    workspace.value.notes
      .filter((note) => !note.archived && (note.tags || []).includes('热榜收藏'))
      .map((note) => note.title),
  ),
)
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

onShow(() => {
  state.value = getHotBoardsSnapshot()
  workspace.value = getWorkspaceSnapshot()
})

async function refreshBoards() {
  loading.value = true
  await refreshHotBoards()
  state.value = getHotBoardsSnapshot()
  loading.value = false
  uni.showToast({
    title: capability.value.configured ? '热榜已刷新' : '当前仍使用示例数据',
    icon: 'none',
  })
}

function openItem(item) {
  if (!item.url) {
    uni.showToast({ title: '该条目暂时没有原文链接', icon: 'none' })
    return
  }

  // #ifdef H5
  window.open(item.url, '_blank', 'noopener')
  // #endif

  // #ifndef H5
  uni.setClipboardData({
    data: item.url,
    success: () => {
      uni.showToast({ title: '链接已复制', icon: 'none' })
    },
  })
  // #endif
}

function saveItem(board, item) {
  workspace.value = saveHotItemToNotes(board, item)
  uni.showToast({ title: '已收藏到笔记', icon: 'none' })
}
</script>

<template>
  <view class="app-page">
    <view class="hero-panel">
      <view class="page-header">
        <text class="eyebrow">Hot Radar</text>
        <view class="page-header__row">
          <view>
            <view class="page-title">热榜页要像雷达，不该只是把接口结果平铺出来。</view>
            <view class="page-subtitle">
              现在先看每个来源的头条，再决定要不要展开细看。刷新策略、数据模式和是否能跳原文，也都在一层里说明白。
            </view>
          </view>
          <text class="tiny-badge">{{ capability.strategy }}</text>
        </view>
      </view>

      <view class="feature-grid">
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
            <text>{{ capability.cloudFunctionReady ? '优先云函数代理' : '云函数未启用' }}</text>
            <text>{{ capability.directReady ? '支持前端兜底' : '前端兜底未配置' }}</text>
            <text>每榜 {{ capability.limit }} 条</text>
          </view>
        </view>
      </SectionCard>

      <SectionCard
        title="来源切换"
        subtitle="聚焦某个平台时，直接切过去看。"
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
      title="榜单详情"
      subtitle="把最重要的几条热点按来源分组展示，适合快速扫描。"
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
              </view>
            </view>
            <view class="action-grid hot-rank__actions">
              <button class="ghost-button hot-rank__button" @click="openItem(item)">
                {{ item.url ? '打开原文' : '暂无链接' }}
              </button>
              <button
                class="ghost-button hot-rank__button"
                :class="{ 'hot-rank__button--saved': savedHotTitles.has(item.title) }"
                @click="saveItem(board, item)"
              >
                {{ savedHotTitles.has(item.title) ? '已收进笔记' : '收藏到笔记' }}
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
.hot-hero-card__copy {
  margin-top: 12rpx;
}

.hot-board-grid {
  margin-top: 0;
}

.hot-lane__desc {
  margin-bottom: 16rpx;
}

.hot-rank + .hot-rank {
  margin-top: 14rpx;
}

.hot-rank__head {
  display: flex;
  gap: 18rpx;
  align-items: flex-start;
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

.hot-rank__actions {
  margin-top: 0;
}

.hot-rank__button--saved {
  background: rgba(41, 116, 91, 0.12);
  color: var(--pf-success);
}
</style>
