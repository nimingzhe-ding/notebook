<script setup>
import { computed, reactive, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import BottomNav from '@/components/BottomNav.vue'
import SectionCard from '@/components/SectionCard.vue'
import {
  bulkUpdateTasks,
  createTask,
  getWorkspaceSnapshot,
  moveTask,
  removeTask,
  setTaskArchived,
  toggleTaskStatus,
  updateTask,
} from '@/services/workspace'

const workspace = ref(getWorkspaceSnapshot())
const filterKey = ref('all')
const keyword = ref('')
const viewMode = ref('board')
const editingTaskId = ref('')
const selectedTaskIds = ref([])
const form = reactive({
  title: '',
  area: '产品',
  due: '',
  remindAt: '',
  priority: 'P1',
})
const editForm = reactive({
  title: '',
  area: '',
  due: '',
  remindAt: '',
  priority: 'P1',
})

const allTasks = computed(() => workspace.value.tasks)
const activeTasks = computed(() => allTasks.value.filter((item) => !item.archived))
const archivedTasks = computed(() => allTasks.value.filter((item) => item.archived))
const openTasks = computed(() => activeTasks.value.filter((item) => !item.done))
const doneTasks = computed(() => activeTasks.value.filter((item) => item.done))
const criticalTasks = computed(() => openTasks.value.filter((item) => item.priority === 'P0'))
const regularTasks = computed(() => openTasks.value.filter((item) => item.priority !== 'P0'))
const filteredTasks = computed(() => {
  let base = activeTasks.value

  if (filterKey.value === 'critical') {
    base = criticalTasks.value
  } else if (filterKey.value === 'active') {
    base = openTasks.value
  } else if (filterKey.value === 'done') {
    base = doneTasks.value
  } else if (filterKey.value === 'archived') {
    base = archivedTasks.value
  }

  const query = keyword.value.trim().toLowerCase()

  if (!query) {
    return base
  }

  return base.filter((task) =>
    [task.title, task.area, task.due, task.priority]
      .join(' ')
      .toLowerCase()
      .includes(query),
  )
})
const displayedCriticalTasks = computed(() => filteredTasks.value.filter((item) => !item.done && item.priority === 'P0'))
const displayedRegularTasks = computed(() => filteredTasks.value.filter((item) => !item.done && item.priority !== 'P0'))
const displayedDoneTasks = computed(() => filteredTasks.value.filter((item) => item.done))
const displayedArchivedTasks = computed(() => filteredTasks.value.filter((item) => item.archived))
const editingTask = computed(() => allTasks.value.find((item) => item.id === editingTaskId.value) || null)
const scheduledTasks = computed(() => activeTasks.value.filter((item) => item.remindAt))
const unscheduledTasks = computed(() => activeTasks.value.filter((item) => !item.remindAt))
const agendaDays = computed(() => {
  const baseDate = new Date()

  return Array.from({ length: 7 }).map((_, offset) => {
    const date = new Date(baseDate)
    date.setDate(baseDate.getDate() + offset)
    const iso = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    const label = `${date.getMonth() + 1} 月 ${date.getDate()} 日`
    const tasks = activeTasks.value.filter((task) => task.remindAt && task.remindAt.startsWith(iso))

    return {
      iso,
      label,
      weekday: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getDay()],
      tasks,
    }
  })
})

onShow(() => {
  workspace.value = getWorkspaceSnapshot()
  selectedTaskIds.value = []
})

function submitTask() {
  if (!form.title.trim()) {
    uni.showToast({ title: '先输入任务标题', icon: 'none' })
    return
  }

  workspace.value = createTask({
    title: form.title,
    area: form.area,
    due: form.due || '待安排',
    remindAt: form.remindAt,
    priority: form.priority,
  })
  form.title = ''
  form.due = ''
  form.remindAt = ''
  form.priority = 'P1'
  uni.showToast({ title: '任务已创建', icon: 'none' })
}

function startEdit(task) {
  editingTaskId.value = task.id
  editForm.title = task.title
  editForm.area = task.area
  editForm.due = task.due
  editForm.remindAt = task.remindAt || ''
  editForm.priority = task.priority
}

function saveTaskEdit() {
  if (!editingTaskId.value) {
    return
  }

  if (!editForm.title.trim()) {
    uni.showToast({ title: '任务标题不能为空', icon: 'none' })
    return
  }

  workspace.value = updateTask(editingTaskId.value, {
    title: editForm.title,
    area: editForm.area,
    due: editForm.due,
    remindAt: editForm.remindAt,
    priority: editForm.priority,
  })
  uni.showToast({ title: '任务已更新', icon: 'none' })
}

function cancelEdit() {
  editingTaskId.value = ''
}

function toggleSelect(taskId) {
  if (selectedTaskIds.value.includes(taskId)) {
    selectedTaskIds.value = selectedTaskIds.value.filter((item) => item !== taskId)
    return
  }

  selectedTaskIds.value = [...selectedTaskIds.value, taskId]
}

function runTaskBatch(action) {
  if (!selectedTaskIds.value.length) {
    uni.showToast({ title: '先选择任务', icon: 'none' })
    return
  }

  workspace.value = bulkUpdateTasks(selectedTaskIds.value, action)
  selectedTaskIds.value = []
  editingTaskId.value = ''
  uni.showToast({ title: '批量操作已执行', icon: 'none' })
}

function toggleTask(taskId) {
  workspace.value = toggleTaskStatus(taskId)
}

function archiveTask(taskId, archived = true) {
  workspace.value = setTaskArchived(taskId, archived)
  if (archived && editingTaskId.value === taskId) {
    editingTaskId.value = ''
  }
  selectedTaskIds.value = selectedTaskIds.value.filter((item) => item !== taskId)
  uni.showToast({ title: archived ? '任务已归档' : '任务已恢复', icon: 'none' })
}

function moveTaskItem(taskId, direction) {
  workspace.value = moveTask(taskId, direction)
}

function deleteTask(taskId) {
  workspace.value = removeTask(taskId)
  selectedTaskIds.value = selectedTaskIds.value.filter((item) => item !== taskId)
  uni.showToast({ title: '任务已删除', icon: 'none' })
}

function pad(value) {
  return String(value).padStart(2, '0')
}
</script>

<template>
  <view class="app-page">
    <view class="hero-panel">
      <view class="page-header">
        <text class="eyebrow">Planner</text>
        <view class="page-header__row">
          <view>
            <view class="page-title">计划页应该像调度台，而不是输入框堆积。</view>
            <view class="page-subtitle">
              我把它改成了“快速录入 + 队列总览 + 三栏任务板”的结构。手机上能快速记，桌面上能连续整理。
            </view>
          </view>
          <text class="tiny-badge">Queue</text>
        </view>
      </view>

      <view class="dashboard-grid">
        <view class="dashboard-card metric-card metric-warm">
          <view class="dashboard-card__title">未完成</view>
          <view class="dashboard-card__value">{{ openTasks.length }}</view>
          <view class="dashboard-card__meta">当前仍在推进的任务</view>
        </view>
        <view class="dashboard-card metric-card metric-rose">
          <view class="dashboard-card__title">P0 压力</view>
          <view class="dashboard-card__value">{{ criticalTasks.length }}</view>
          <view class="dashboard-card__meta">最高优先级项</view>
        </view>
        <view class="dashboard-card metric-card metric-green">
          <view class="dashboard-card__title">已完成</view>
          <view class="dashboard-card__value">{{ doneTasks.length }}</view>
          <view class="dashboard-card__meta">完成后仍保留记录</view>
        </view>
        <view class="dashboard-card metric-card metric-ink">
          <view class="dashboard-card__title">已设提醒</view>
          <view class="dashboard-card__value">{{ scheduledTasks.length }}</view>
          <view class="dashboard-card__meta">未设提醒 {{ unscheduledTasks.length }}</view>
        </view>
      </view>
    </view>

    <view class="info-grid section-stack">
      <SectionCard
        title="快速录入"
        subtitle="先把关键字段录进去，后续再加提醒和更多属性。"
        badge="Create"
      >
        <view class="form-shell">
          <view class="field-stack">
            <view class="field-group">
              <text class="field-label">任务标题</text>
              <input v-model="form.title" class="text-input" placeholder="例如：整理产品周报结构" />
            </view>

            <view class="field-row">
              <view class="field-group">
                <text class="field-label">归属</text>
                <input v-model="form.area" class="text-input" placeholder="产品 / 运营 / 开发" />
              </view>
              <view class="field-group">
                <text class="field-label">截止时间</text>
                <input v-model="form.due" class="text-input" placeholder="今天 18:00 / 本周五" />
              </view>
              <view class="field-group">
                <text class="field-label">优先级</text>
                <input v-model="form.priority" class="text-input" placeholder="P0 / P1 / P2" />
              </view>
            </view>

            <view class="field-group">
              <text class="field-label">提醒时间</text>
              <input v-model="form.remindAt" class="text-input" placeholder="例如：2026-04-09 09:30" />
            </view>

            <button class="primary-button" @click="submitTask">新增任务</button>
          </view>
        </view>
      </SectionCard>

      <SectionCard
        title="筛选与状态"
        subtitle="高频筛选要在同一层，不需要额外进弹窗。"
        badge="Filter"
      >
        <view class="field-group planner-search">
          <text class="field-label">搜索任务</text>
          <input v-model="keyword" class="text-input" placeholder="搜索标题、归属、时间或优先级" />
        </view>
        <view class="filter-row">
          <text class="filter-chip" :class="{ 'filter-chip--active': filterKey === 'all' }" @click="filterKey = 'all'">全部</text>
          <text class="filter-chip" :class="{ 'filter-chip--active': filterKey === 'critical' }" @click="filterKey = 'critical'">只看 P0</text>
          <text class="filter-chip" :class="{ 'filter-chip--active': filterKey === 'active' }" @click="filterKey = 'active'">进行中</text>
          <text class="filter-chip" :class="{ 'filter-chip--active': filterKey === 'done' }" @click="filterKey = 'done'">已完成</text>
          <text class="filter-chip" :class="{ 'filter-chip--active': filterKey === 'archived' }" @click="filterKey = 'archived'">已归档</text>
        </view>
        <view class="filter-row planner-view-row">
          <text class="filter-chip" :class="{ 'filter-chip--active': viewMode === 'board' }" @click="viewMode = 'board'">任务板</text>
          <text class="filter-chip" :class="{ 'filter-chip--active': viewMode === 'calendar' }" @click="viewMode = 'calendar'">日历视图</text>
        </view>
        <view class="divider" />
        <view class="list-card">
          <view class="list-title">当前结果 {{ filteredTasks.length }} 项</view>
          <view class="meta-row">
            <text>待同步 {{ workspace.sync.pendingChanges }}</text>
            <text>{{ workspace.sync.status }}</text>
          </view>
        </view>
        <view class="divider" />
        <view class="field-stack">
          <view class="list-title">批量操作</view>
          <view class="meta-row">
            <text>已选择 {{ selectedTaskIds.length }} 项</text>
          </view>
          <view class="action-grid planner-batch-grid">
            <button class="ghost-button" @click="runTaskBatch('complete')">批量完成</button>
            <button class="ghost-button" @click="runTaskBatch('archive')">批量归档</button>
            <button class="ghost-button" @click="runTaskBatch('restore')">批量恢复</button>
            <button class="danger-button" @click="runTaskBatch('delete')">批量删除</button>
          </view>
        </view>
      </SectionCard>
    </view>

    <SectionCard
      v-if="viewMode === 'board'"
      title="任务板"
      subtitle="把不同状态拆成三栏，浏览和调整都会比单列列表顺手。"
      badge="Board"
    >
      <view class="info-grid planner-main-grid">
        <view class="lane">
          <view class="lane__header">
            <text class="lane__title">关键任务</text>
            <text class="lane__count">{{ displayedCriticalTasks.length }}</text>
          </view>
          <view v-if="displayedCriticalTasks.length">
            <view v-for="task in displayedCriticalTasks" :key="task.id" class="list-card planner-card">
              <view class="planner-card__title-row">
                <view class="list-title">{{ task.title }}</view>
                <text class="filter-chip" :class="{ 'filter-chip--active': selectedTaskIds.includes(task.id) }" @click="toggleSelect(task.id)">
                  {{ selectedTaskIds.includes(task.id) ? '已选' : '选择' }}
                </text>
              </view>
              <view class="meta-row">
                <text>{{ task.area }}</text>
                <text>{{ task.due }}</text>
                <text v-if="task.remindAt">{{ task.remindAt }}</text>
              </view>
              <view class="toolbar-row planner-card__actions">
                <button class="ghost-button" @click="moveTaskItem(task.id, 'up')">上移</button>
                <button class="ghost-button" @click="moveTaskItem(task.id, 'down')">下移</button>
                <button class="ghost-button" @click="startEdit(task)">编辑</button>
                <button class="ghost-button" @click="toggleTask(task.id)">标记完成</button>
                <button class="ghost-button" @click="archiveTask(task.id, true)">归档</button>
                <button class="danger-button" @click="deleteTask(task.id)">删除</button>
              </view>
            </view>
          </view>
          <view v-else class="empty-state">
            <view class="empty-state__title">没有 P0 任务</view>
            <view class="empty-state__text">关键任务清空时，这一栏会很安静。</view>
          </view>
        </view>

        <view class="lane">
          <view class="lane__header">
            <text class="lane__title">执行中</text>
            <text class="lane__count">{{ displayedRegularTasks.length }}</text>
          </view>
          <view v-if="displayedRegularTasks.length">
            <view v-for="task in displayedRegularTasks" :key="task.id" class="list-card planner-card">
              <view class="planner-card__title-row">
                <view class="list-title">{{ task.title }}</view>
                <text class="filter-chip" :class="{ 'filter-chip--active': selectedTaskIds.includes(task.id) }" @click="toggleSelect(task.id)">
                  {{ selectedTaskIds.includes(task.id) ? '已选' : '选择' }}
                </text>
              </view>
              <view class="meta-row">
                <text>{{ task.area }}</text>
                <text>{{ task.due }}</text>
                <text>{{ task.priority }}</text>
                <text v-if="task.remindAt">{{ task.remindAt }}</text>
              </view>
              <view class="toolbar-row planner-card__actions">
                <button class="ghost-button" @click="moveTaskItem(task.id, 'up')">上移</button>
                <button class="ghost-button" @click="moveTaskItem(task.id, 'down')">下移</button>
                <button class="ghost-button" @click="startEdit(task)">编辑</button>
                <button class="ghost-button" @click="toggleTask(task.id)">标记完成</button>
                <button class="ghost-button" @click="archiveTask(task.id, true)">归档</button>
                <button class="danger-button" @click="deleteTask(task.id)">删除</button>
              </view>
            </view>
          </view>
          <view v-else class="empty-state">
            <view class="empty-state__title">执行队列为空</view>
            <view class="empty-state__text">新任务会出现在这里。</view>
          </view>
        </view>

        <view class="lane">
          <view class="lane__header">
            <text class="lane__title">已完成</text>
            <text class="lane__count">{{ displayedDoneTasks.length }}</text>
          </view>
          <view v-if="displayedDoneTasks.length">
            <view v-for="task in displayedDoneTasks" :key="task.id" class="list-card planner-card">
              <view class="planner-card__title-row">
                <view class="list-title">{{ task.title }}</view>
                <text class="filter-chip" :class="{ 'filter-chip--active': selectedTaskIds.includes(task.id) }" @click="toggleSelect(task.id)">
                  {{ selectedTaskIds.includes(task.id) ? '已选' : '选择' }}
                </text>
              </view>
              <view class="meta-row">
                <text>{{ task.area }}</text>
                <text>{{ task.due }}</text>
                <text v-if="task.remindAt">{{ task.remindAt }}</text>
              </view>
              <view class="toolbar-row planner-card__actions">
                <button class="ghost-button" @click="moveTaskItem(task.id, 'up')">上移</button>
                <button class="ghost-button" @click="moveTaskItem(task.id, 'down')">下移</button>
                <button class="ghost-button" @click="startEdit(task)">编辑</button>
                <button class="ghost-button" @click="toggleTask(task.id)">恢复任务</button>
                <button class="ghost-button" @click="archiveTask(task.id, true)">归档</button>
                <button class="danger-button" @click="deleteTask(task.id)">删除</button>
              </view>
            </view>
          </view>
          <view v-else class="empty-state">
            <view class="empty-state__title">还没有完成记录</view>
            <view class="empty-state__text">完成任务后会沉淀到这里。</view>
          </view>
        </view>

        <SectionCard
          title="编辑任务"
          subtitle="选中一条任务后，直接在右侧修改关键字段。"
          badge="Editor"
        >
          <view v-if="editingTask" class="form-shell">
            <view class="field-stack">
              <view class="field-group">
                <text class="field-label">任务标题</text>
                <input v-model="editForm.title" class="text-input" placeholder="修改任务标题" />
              </view>
              <view class="field-group">
                <text class="field-label">归属</text>
                <input v-model="editForm.area" class="text-input" placeholder="修改归属" />
              </view>
              <view class="field-group">
                <text class="field-label">截止时间</text>
                <input v-model="editForm.due" class="text-input" placeholder="修改截止时间" />
              </view>
              <view class="field-group">
                <text class="field-label">优先级</text>
                <input v-model="editForm.priority" class="text-input" placeholder="修改优先级" />
              </view>
              <view class="field-group">
                <text class="field-label">提醒时间</text>
                <input v-model="editForm.remindAt" class="text-input" placeholder="修改提醒时间" />
              </view>
              <view class="toolbar-row">
                <button class="primary-button" @click="saveTaskEdit">保存修改</button>
                <button class="ghost-button" @click="cancelEdit">取消编辑</button>
              </view>
            </view>
          </view>
          <view v-else class="empty-state">
            <view class="empty-state__title">先选中一条任务</view>
            <view class="empty-state__text">点击任意任务上的“编辑”，右侧会出现编辑表单。</view>
          </view>
        </SectionCard>
      </view>
    </SectionCard>

    <SectionCard
      v-else
      title="日历视图"
      subtitle="按提醒时间看接下来一周的任务分布，方便安排节奏。"
      badge="Calendar"
    >
      <view class="feature-grid planner-calendar-grid">
        <view v-for="day in agendaDays" :key="day.iso" class="lane planner-day">
          <view class="lane__header">
            <view>
              <view class="lane__title">{{ day.label }}</view>
              <view class="lane__count">{{ day.weekday }}</view>
            </view>
            <text class="tiny-badge">{{ day.tasks.length }} 项</text>
          </view>
          <view v-if="day.tasks.length">
            <view v-for="task in day.tasks" :key="task.id" class="list-card planner-card">
              <view class="list-title">{{ task.title }}</view>
              <view class="meta-row">
                <text>{{ task.area }}</text>
                <text>{{ task.remindAt }}</text>
                <text>{{ task.priority }}</text>
              </view>
            </view>
          </view>
          <view v-else class="empty-state">
            <view class="empty-state__title">当天没有提醒</view>
            <view class="empty-state__text">可以在左侧录入任务时填写提醒时间。</view>
          </view>
        </view>
      </view>

      <view class="divider" />
      <view class="lane">
        <view class="lane__header">
          <text class="lane__title">未设置提醒</text>
          <text class="lane__count">{{ unscheduledTasks.length }}</text>
        </view>
        <view v-if="unscheduledTasks.length" class="feature-grid planner-unscheduled-grid">
          <view v-for="task in unscheduledTasks" :key="task.id" class="list-card">
            <view class="list-title">{{ task.title }}</view>
            <view class="meta-row">
              <text>{{ task.area }}</text>
              <text>{{ task.due }}</text>
            </view>
          </view>
        </view>
        <view v-else class="empty-state">
          <view class="empty-state__title">所有任务都已设提醒</view>
          <view class="empty-state__text">这一块就不会再堆任务。</view>
        </view>
      </view>
    </SectionCard>

    <SectionCard
      title="归档箱"
      subtitle="不想删的旧任务先放这里，需要时再恢复。"
      badge="Archive"
    >
      <view v-if="archivedTasks.length" class="feature-grid">
        <view v-for="task in displayedArchivedTasks.length ? displayedArchivedTasks : archivedTasks" :key="task.id" class="list-card planner-card">
          <view class="planner-card__title-row">
            <view class="list-title">{{ task.title }}</view>
            <text class="filter-chip" :class="{ 'filter-chip--active': selectedTaskIds.includes(task.id) }" @click="toggleSelect(task.id)">
              {{ selectedTaskIds.includes(task.id) ? '已选' : '选择' }}
            </text>
          </view>
          <view class="meta-row">
            <text>{{ task.area }}</text>
            <text>{{ task.due }}</text>
            <text>{{ task.done ? '已完成' : '未完成' }}</text>
          </view>
          <view class="toolbar-row planner-card__actions">
            <button class="ghost-button" @click="archiveTask(task.id, false)">恢复</button>
            <button class="danger-button" @click="deleteTask(task.id)">彻底删除</button>
          </view>
        </view>
      </view>
      <view v-else class="empty-state">
        <view class="empty-state__title">归档箱还是空的</view>
        <view class="empty-state__text">任务归档后会集中放在这里。</view>
      </view>
    </SectionCard>

    <BottomNav active="planner" />
  </view>
</template>

<style scoped lang="scss">
.planner-search {
  margin-bottom: 18rpx;
}

.planner-view-row {
  margin-top: 12rpx;
}

.planner-main-grid {
  margin-top: 0;
}

.planner-batch-grid {
  margin-top: 8rpx;
}

.planner-card__title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}

.planner-card + .planner-card {
  margin-top: 16rpx;
}

.planner-card__actions {
  margin-top: 20rpx;
}

.planner-calendar-grid,
.planner-unscheduled-grid {
  margin-top: 0;
}

@media screen and (min-width: 960px) {
  .planner-main-grid {
    grid-template-columns: 1.55fr 0.85fr;
  }

  .planner-calendar-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .planner-unscheduled-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .planner-card__actions {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}
</style>
