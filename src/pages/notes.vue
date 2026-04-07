<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import BottomNav from '@/components/BottomNav.vue'
import SectionCard from '@/components/SectionCard.vue'
import {
  bulkUpdateNotes,
  createNote,
  deleteNote,
  getWorkspaceSnapshot,
  setNoteArchived,
  toggleNotePin,
  updateNote,
} from '@/services/workspace'

const workspace = ref(getWorkspaceSnapshot())
const keyword = ref('')
const filterKey = ref('all')
const activeNoteId = ref('')
const selectedNoteIds = ref([])
const form = reactive({
  title: '',
  excerpt: '',
  tags: '',
})
const editMode = ref(false)
const editForm = reactive({
  title: '',
  excerpt: '',
  tags: '',
})

const allNotes = computed(() => workspace.value.notes)
const activeNotes = computed(() => allNotes.value.filter((item) => !item.archived))
const archivedNotes = computed(() => allNotes.value.filter((item) => item.archived))
const noteCount = computed(() => activeNotes.value.length)
const pinnedCount = computed(() => activeNotes.value.filter((item) => item.pinned).length)
const filteredNotes = computed(() => {
  const query = keyword.value.trim().toLowerCase()

  return (filterKey.value === 'archived' ? archivedNotes.value : activeNotes.value).filter((note) => {
    const byPin = filterKey.value === 'all'
      ? true
      : filterKey.value === 'pinned'
        ? note.pinned
        : filterKey.value === 'regular'
          ? !note.pinned
          : true

    if (!byPin) {
      return false
    }

    if (!query) {
      return true
    }

    return [note.title, note.excerpt, ...(note.tags || [])]
      .join(' ')
      .toLowerCase()
      .includes(query)
  })
})
const activeNote = computed(() => {
  const current = filteredNotes.value.find((item) => item.id === activeNoteId.value)
  return current || filteredNotes.value[0] || null
})

watch(
  filteredNotes,
  (list) => {
    if (!list.length) {
      activeNoteId.value = ''
      return
    }

    if (!list.find((item) => item.id === activeNoteId.value)) {
      activeNoteId.value = list[0].id
    }
  },
  { immediate: true },
)
watch(activeNote, (note) => {
  if (!note) {
    editMode.value = false
    editForm.title = ''
    editForm.excerpt = ''
    editForm.tags = ''
    return
  }

  editForm.title = note.title
  editForm.excerpt = note.excerpt
  editForm.tags = (note.tags || []).join(' ')
}, { immediate: true })

onShow(() => {
  workspace.value = getWorkspaceSnapshot()
  selectedNoteIds.value = []
})

function submitNote() {
  if (!form.title.trim() || !form.excerpt.trim()) {
    uni.showToast({ title: '标题和内容都要填', icon: 'none' })
    return
  }

  const tags = form.tags
    .split(/[\s,，#]+/)
    .map((item) => item.trim())
    .filter(Boolean)

  workspace.value = createNote({
    title: form.title,
    excerpt: form.excerpt,
    tags,
  })

  activeNoteId.value = workspace.value.notes[0]?.id || ''
  form.title = ''
  form.excerpt = ''
  form.tags = ''
  uni.showToast({ title: '笔记已保存', icon: 'none' })
}

function togglePin(noteId) {
  workspace.value = toggleNotePin(noteId)
}

function removeNote(noteId) {
  workspace.value = deleteNote(noteId)
  selectedNoteIds.value = selectedNoteIds.value.filter((item) => item !== noteId)
  uni.showToast({ title: '笔记已删除', icon: 'none' })
}

function selectNote(noteId) {
  activeNoteId.value = noteId
  editMode.value = false
}

function toggleSelect(noteId) {
  if (selectedNoteIds.value.includes(noteId)) {
    selectedNoteIds.value = selectedNoteIds.value.filter((item) => item !== noteId)
    return
  }

  selectedNoteIds.value = [...selectedNoteIds.value, noteId]
}

function archiveNote(noteId, archived = true) {
  workspace.value = setNoteArchived(noteId, archived)
  selectedNoteIds.value = selectedNoteIds.value.filter((item) => item !== noteId)
  if (activeNoteId.value === noteId && archived) {
    activeNoteId.value = ''
  }
  uni.showToast({ title: archived ? '笔记已归档' : '笔记已恢复', icon: 'none' })
}

function runNoteBatch(action) {
  if (!selectedNoteIds.value.length) {
    uni.showToast({ title: '先选择笔记', icon: 'none' })
    return
  }

  workspace.value = bulkUpdateNotes(selectedNoteIds.value, action)
  selectedNoteIds.value = []
  editMode.value = false
  uni.showToast({ title: '批量操作已执行', icon: 'none' })
}

function saveNoteEdit() {
  if (!activeNote.value) {
    return
  }

  if (!editForm.title.trim() || !editForm.excerpt.trim()) {
    uni.showToast({ title: '标题和内容都要填', icon: 'none' })
    return
  }

  const tags = editForm.tags
    .split(/[\s,，#]+/)
    .map((item) => item.trim())
    .filter(Boolean)

  workspace.value = updateNote(activeNote.value.id, {
    title: editForm.title,
    excerpt: editForm.excerpt,
    tags,
  })
  editMode.value = false
  uni.showToast({ title: '笔记已更新', icon: 'none' })
}
</script>

<template>
  <view class="app-page">
    <view class="hero-panel">
      <view class="page-header">
        <text class="eyebrow">Notes</text>
        <view class="page-header__row">
          <view>
            <view class="page-title">笔记页应该像资料库，不该只是一些孤立卡片。</view>
            <view class="page-subtitle">
              我把它拆成了“录入区 + 当前预览 + 检索库”。这样记内容、找内容、固定重点内容，三件事在一个页面内闭环。
            </view>
          </view>
          <text class="tiny-badge">{{ noteCount }} 篇</text>
        </view>
      </view>

      <view class="dashboard-grid">
        <view class="dashboard-card metric-card metric-ink">
          <view class="dashboard-card__title">笔记总量</view>
          <view class="dashboard-card__value">{{ noteCount }}</view>
          <view class="dashboard-card__meta">当前资料库规模</view>
        </view>
        <view class="dashboard-card metric-card metric-green">
          <view class="dashboard-card__title">置顶内容</view>
          <view class="dashboard-card__value">{{ pinnedCount }}</view>
          <view class="dashboard-card__meta">长期保留在前排的内容</view>
        </view>
        <view class="dashboard-card metric-card metric-warm">
          <view class="dashboard-card__title">待同步</view>
          <view class="dashboard-card__value">{{ workspace.sync.pendingChanges }}</view>
          <view class="dashboard-card__meta">新内容会记入同步队列</view>
        </view>
      </view>
    </view>

    <view class="info-grid section-stack">
      <SectionCard
        title="写一条新笔记"
        subtitle="记录想法、结论、会议纪要和热榜观察都足够快。"
        badge="Create"
      >
        <view class="form-shell">
          <view class="field-stack">
            <view class="field-group">
              <text class="field-label">标题</text>
              <input v-model="form.title" class="text-input" placeholder="例如：内容选题方向调整" />
            </view>

            <view class="field-group">
              <text class="field-label">内容摘要</text>
              <textarea
                v-model="form.excerpt"
                class="text-area"
                maxlength="-1"
                auto-height
                placeholder="直接记录结论、待办或判断。"
              />
            </view>

            <view class="field-group">
              <text class="field-label">标签</text>
              <input v-model="form.tags" class="text-input" placeholder="例如：产品 热榜 周报" />
            </view>

            <button class="primary-button" @click="submitNote">保存笔记</button>
          </view>
        </view>
      </SectionCard>

      <SectionCard
        title="当前预览"
        subtitle="先把一条内容完整看清，再决定是否置顶或删除。"
        badge="Preview"
      >
        <view v-if="activeNote" class="surface-panel surface-panel--dark">
          <template v-if="!editMode">
            <view class="list-title">{{ activeNote.title }}</view>
            <view class="meta-row">
              <text>{{ activeNote.updatedAt }}</text>
              <text>{{ activeNote.pinned ? '置顶笔记' : '普通笔记' }}</text>
            </view>
            <view class="divider" />
            <view class="surface-copy">{{ activeNote.excerpt }}</view>
            <view class="chip-row note-preview__tags">
              <text v-for="tag in activeNote.tags" :key="tag" class="inline-tag">{{ tag }}</text>
            </view>
            <view class="toolbar-row note-preview__actions">
              <button class="ghost-button" @click="editMode = true">编辑内容</button>
              <button class="ghost-button" @click="togglePin(activeNote.id)">
                {{ activeNote.pinned ? '取消置顶' : '设为置顶' }}
              </button>
              <button class="danger-button" @click="removeNote(activeNote.id)">删除笔记</button>
            </view>
          </template>
          <template v-else>
            <view class="field-stack">
              <view class="field-group">
                <text class="field-label">标题</text>
                <input v-model="editForm.title" class="text-input" placeholder="修改笔记标题" />
              </view>
              <view class="field-group">
                <text class="field-label">内容</text>
                <textarea
                  v-model="editForm.excerpt"
                  class="text-area"
                  maxlength="-1"
                  auto-height
                  placeholder="修改笔记内容"
                />
              </view>
              <view class="field-group">
                <text class="field-label">标签</text>
                <input v-model="editForm.tags" class="text-input" placeholder="修改标签" />
              </view>
              <view class="toolbar-row note-preview__actions">
                <button class="primary-button" @click="saveNoteEdit">保存修改</button>
                <button class="ghost-button" @click="editMode = false">取消编辑</button>
              </view>
            </view>
          </template>
        </view>
        <view v-else class="empty-state">
          <view class="empty-state__title">暂无可预览内容</view>
          <view class="empty-state__text">先创建一条笔记，或者调整筛选条件。</view>
        </view>
      </SectionCard>
    </view>

    <SectionCard
      title="资料库"
      :subtitle="`当前结果 ${filteredNotes.length} 条`"
      badge="Library"
    >
      <view class="filter-row">
        <text class="filter-chip" :class="{ 'filter-chip--active': filterKey === 'all' }" @click="filterKey = 'all'">全部</text>
        <text class="filter-chip" :class="{ 'filter-chip--active': filterKey === 'pinned' }" @click="filterKey = 'pinned'">只看置顶</text>
        <text class="filter-chip" :class="{ 'filter-chip--active': filterKey === 'regular' }" @click="filterKey = 'regular'">只看普通</text>
        <text class="filter-chip" :class="{ 'filter-chip--active': filterKey === 'archived' }" @click="filterKey = 'archived'">已归档</text>
      </view>

      <view class="field-group notes-search">
        <text class="field-label">搜索</text>
        <input v-model="keyword" class="text-input" placeholder="搜索标题、内容或标签" />
      </view>

      <view class="action-grid notes-batch-grid">
        <button class="ghost-button" @click="runNoteBatch('pin')">批量置顶</button>
        <button class="ghost-button" @click="runNoteBatch('archive')">批量归档</button>
        <button class="ghost-button" @click="runNoteBatch('restore')">批量恢复</button>
        <button class="danger-button" @click="runNoteBatch('delete')">批量删除</button>
      </view>

      <view v-if="filteredNotes.length" class="feature-grid notes-grid">
        <view
          v-for="note in filteredNotes"
          :key="note.id"
          class="list-card note-library"
          :class="{ 'note-library--active': activeNote && note.id === activeNote.id }"
          @click="selectNote(note.id)"
        >
          <view class="note-library__head">
            <view class="list-title">{{ note.title }}</view>
            <view class="note-library__actions-inline">
              <text v-if="note.pinned" class="status-pill status-pill--done">Pinned</text>
              <text class="filter-chip" :class="{ 'filter-chip--active': selectedNoteIds.includes(note.id) }" @click.stop="toggleSelect(note.id)">
                {{ selectedNoteIds.includes(note.id) ? '已选' : '选择' }}
              </text>
            </view>
          </view>
          <view class="list-subtitle">{{ note.excerpt }}</view>
          <view class="meta-row">
            <text>{{ note.updatedAt }}</text>
            <text>{{ note.tags.length }} 个标签</text>
          </view>
          <view class="chip-row note-library__tags">
            <text v-for="tag in note.tags" :key="tag" class="inline-tag">{{ tag }}</text>
          </view>
          <view class="toolbar-row note-library__footer">
            <button class="ghost-button" @click.stop="archiveNote(note.id, !note.archived)">
              {{ note.archived ? '恢复笔记' : '归档笔记' }}
            </button>
            <button class="danger-button" @click.stop="removeNote(note.id)">删除</button>
          </view>
        </view>
      </view>

      <view v-else class="empty-state">
        <view class="empty-state__title">没有匹配的笔记</view>
        <view class="empty-state__text">换个关键词，或者先新增一条。</view>
      </view>
    </SectionCard>

    <SectionCard
      title="归档箱"
      subtitle="不常用但不想删的内容先沉到底部。"
      badge="Archive"
    >
      <view v-if="archivedNotes.length" class="feature-grid notes-grid">
        <view
          v-for="note in archivedNotes"
          :key="note.id"
          class="list-card note-library"
        >
          <view class="note-library__head">
            <view class="list-title">{{ note.title }}</view>
            <text class="filter-chip" :class="{ 'filter-chip--active': selectedNoteIds.includes(note.id) }" @click.stop="toggleSelect(note.id)">
              {{ selectedNoteIds.includes(note.id) ? '已选' : '选择' }}
            </text>
          </view>
          <view class="list-subtitle">{{ note.excerpt }}</view>
          <view class="meta-row">
            <text>{{ note.updatedAt }}</text>
            <text>已归档</text>
          </view>
          <view class="toolbar-row note-library__footer">
            <button class="ghost-button" @click="archiveNote(note.id, false)">恢复</button>
            <button class="danger-button" @click="removeNote(note.id)">删除</button>
          </view>
        </view>
      </view>
      <view v-else class="empty-state">
        <view class="empty-state__title">归档箱还是空的</view>
        <view class="empty-state__text">不常用的笔记归档后会放在这里。</view>
      </view>
    </SectionCard>

    <BottomNav active="notes" />
  </view>
</template>

<style scoped lang="scss">
.notes-search {
  margin-top: 18rpx;
}

.notes-batch-grid {
  margin-top: 18rpx;
}

.note-preview__tags,
.note-preview__actions {
  margin-top: 18rpx;
}

.notes-grid {
  margin-top: 18rpx;
}

.note-library {
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.note-library--active {
  border-color: rgba(188, 93, 50, 0.24);
  transform: translateY(-4rpx);
}

.note-library__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}

.note-library__actions-inline {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10rpx;
}

.note-library__tags {
  margin-top: 16rpx;
}

.note-library__footer {
  margin-top: 16rpx;
}
</style>
