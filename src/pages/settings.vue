<script setup>
import { computed, reactive, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import BottomNav from '@/components/BottomNav.vue'
import SectionCard from '@/components/SectionCard.vue'
import {
  exportWorkspaceBackup,
  getWorkspaceSnapshot,
  importWorkspaceBackup,
  resetWorkspace,
  updateProductProfile,
} from '@/services/workspace'

const workspace = ref(getWorkspaceSnapshot())
const backupText = ref('')
const importText = ref('')
const profileForm = reactive({
  name: '',
  slogan: '',
  summary: '',
  focusBlocks: '',
})

const repository = computed(() => workspace.value.sync.repository || {})

onShow(() => {
  refreshWorkspace()
})

function refreshWorkspace() {
  workspace.value = getWorkspaceSnapshot()
  profileForm.name = workspace.value.product.name || ''
  profileForm.slogan = workspace.value.product.slogan || ''
  profileForm.summary = workspace.value.product.summary || ''
  profileForm.focusBlocks = (workspace.value.focusBlocks || []).join('\n')
}

function saveProfile() {
  workspace.value = updateProductProfile({
    name: profileForm.name,
    slogan: profileForm.slogan,
    summary: profileForm.summary,
    focusBlocks: profileForm.focusBlocks
      .split(/\n+/)
      .map((item) => item.trim())
      .filter(Boolean),
  })
  uni.showToast({ title: '工作区信息已更新', icon: 'none' })
}

function generateBackup() {
  const backup = exportWorkspaceBackup()
  backupText.value = backup.text
  uni.showToast({ title: '备份已生成', icon: 'none' })
}

function copyBackup() {
  if (!backupText.value) {
    generateBackup()
  }

  uni.setClipboardData({
    data: backupText.value,
    success: () => {
      uni.showToast({ title: '备份 JSON 已复制', icon: 'none' })
    },
  })
}

function downloadBackup() {
  if (!backupText.value) {
    generateBackup()
  }

  // #ifdef H5
  const backup = exportWorkspaceBackup()
  const blob = new Blob([backup.text], { type: 'application/json;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = backup.filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(link.href)
  uni.showToast({ title: '备份文件已下载', icon: 'none' })
  // #endif

  // #ifndef H5
  copyBackup()
  // #endif
}

function runImport() {
  if (!importText.value.trim()) {
    uni.showToast({ title: '先粘贴备份 JSON', icon: 'none' })
    return
  }

  try {
    workspace.value = importWorkspaceBackup(importText.value)
    importText.value = ''
    backupText.value = ''
    refreshWorkspace()
    uni.showToast({ title: '备份已导入', icon: 'none' })
  } catch (error) {
    uni.showToast({
      title: error instanceof Error ? error.message : '导入失败',
      icon: 'none',
    })
  }
}

function confirmReset() {
  uni.showModal({
    title: '重置本地工作区',
    content: '这会清空当前设备上的本地数据，并恢复默认内容。云端数据不会自动删除。',
    confirmText: '继续重置',
    success: (result) => {
      if (!result.confirm) {
        return
      }

      workspace.value = resetWorkspace()
      backupText.value = ''
      importText.value = ''
      refreshWorkspace()
      uni.showToast({ title: '本地工作区已重置', icon: 'none' })
    },
  })
}
</script>

<template>
  <view class="app-page">
    <view class="hero-panel">
      <view class="page-header">
        <text class="eyebrow">Settings</text>
        <view class="page-header__row">
          <view>
            <view class="page-title">把工作区配置、数据备份和恢复控制权交还给用户。</view>
            <view class="page-subtitle">
              真正的产品不能只有任务和笔记页。这里集中处理工作区信息、数据备份、导入恢复和本地重置。
            </view>
          </view>
          <text class="tiny-badge">Workspace</text>
        </view>
      </view>

      <view class="dashboard-grid">
        <view class="dashboard-card metric-card metric-ink">
          <view class="dashboard-card__title">Repository</view>
          <view class="dashboard-card__value">v{{ repository.schemaVersion || 1 }}</view>
          <view class="dashboard-card__meta">{{ repository.storageKey || 'legacy-workspace' }}</view>
        </view>
        <view class="dashboard-card metric-card metric-green">
          <view class="dashboard-card__title">Tasks</view>
          <view class="dashboard-card__value">{{ repository.taskCount || 0 }}</view>
          <view class="dashboard-card__meta">Archived {{ repository.archivedTaskCount || 0 }}</view>
        </view>
        <view class="dashboard-card metric-card metric-warm">
          <view class="dashboard-card__title">Notes</view>
          <view class="dashboard-card__value">{{ repository.noteCount || 0 }}</view>
          <view class="dashboard-card__meta">Archived {{ repository.archivedNoteCount || 0 }}</view>
        </view>
      </view>
    </view>

    <view class="info-grid section-stack">
      <SectionCard
        title="Workspace Profile"
        subtitle="可以直接改产品名、说明和首页 focus 文案。"
        badge="Profile"
      >
        <view class="form-shell">
          <view class="field-stack">
            <view class="field-group">
              <text class="field-label">产品名称</text>
              <input v-model="profileForm.name" class="text-input" placeholder="例如：PlanFlow" />
            </view>
            <view class="field-group">
              <text class="field-label">一句话口号</text>
              <input v-model="profileForm.slogan" class="text-input" placeholder="一句话描述产品价值" />
            </view>
            <view class="field-group">
              <text class="field-label">工作区摘要</text>
              <textarea
                v-model="profileForm.summary"
                class="text-area"
                maxlength="-1"
                auto-height
                placeholder="描述这个工作区当前的目标和定位"
              />
            </view>
            <view class="field-group">
              <text class="field-label">首页 Focus 文案</text>
              <textarea
                v-model="profileForm.focusBlocks"
                class="text-area"
                maxlength="-1"
                auto-height
                placeholder="每行一条，会显示在首页"
              />
            </view>
            <button class="primary-button" @click="saveProfile">保存工作区信息</button>
          </view>
        </view>
      </SectionCard>

      <SectionCard
        title="Repository Health"
        subtitle="给你一个足够清楚的当前数据状态，而不是只看是否能同步。"
        badge="Health"
      >
        <view class="list-card">
          <view class="list-title">{{ workspace.product.name }}</view>
          <view class="list-subtitle">{{ workspace.product.slogan }}</view>
          <view class="meta-row">
            <text>Updated {{ repository.updatedAt || workspace.sync.lastSyncAt }}</text>
            <text v-if="repository.migratedFrom">Migrated {{ repository.migratedFrom }}</text>
          </view>
        </view>
        <view class="divider" />
        <view class="chip-row">
          <text v-for="item in workspace.focusBlocks" :key="item" class="chip">{{ item }}</text>
        </view>
      </SectionCard>
    </view>

    <view class="info-grid section-stack">
      <SectionCard
        title="Export Backup"
        subtitle="导出的是完整 JSON 备份，可以复制、下载，也可以后续再导回。"
        badge="Backup"
      >
        <view class="field-stack">
          <view class="action-grid settings-action-grid">
            <button class="primary-button" @click="generateBackup">生成备份</button>
            <button class="ghost-button" @click="copyBackup">复制 JSON</button>
            <button class="ghost-button" @click="downloadBackup">下载文件</button>
          </view>
          <view class="field-group">
            <text class="field-label">备份内容</text>
            <textarea
              v-model="backupText"
              class="text-area settings-code-area"
              maxlength="-1"
              auto-height
              placeholder="点击“生成备份”后会在这里出现完整 JSON"
            />
          </view>
        </view>
      </SectionCard>

      <SectionCard
        title="Import / Recover"
        subtitle="支持导入完整备份，也兼容旧版 workspace 结构。"
        badge="Recover"
      >
        <view class="field-stack">
          <view class="field-group">
            <text class="field-label">粘贴备份 JSON</text>
            <textarea
              v-model="importText"
              class="text-area settings-code-area"
              maxlength="-1"
              auto-height
              placeholder="把之前导出的 JSON 粘贴到这里"
            />
          </view>
          <button class="primary-button" @click="runImport">导入备份</button>
          <button class="danger-button" @click="confirmReset">重置本地工作区</button>
        </view>
      </SectionCard>
    </view>

    <BottomNav active="settings" />
  </view>
</template>

<style scoped lang="scss">
.settings-action-grid {
  grid-template-columns: 1fr;
}

.settings-code-area {
  min-height: 280rpx;
  font-family: "Consolas", "SFMono-Regular", monospace;
  font-size: 22rpx;
  line-height: 1.5;
}

@media screen and (min-width: 960px) {
  .settings-action-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
