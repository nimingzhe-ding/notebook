import {
  connectCloudbaseSession,
  getCloudErrorMessage,
  getCloudbaseCapability,
  pullWorkspaceRecord,
  pushWorkspaceRecord,
} from '@/services/cloudbase'
import { fetchLiveHotBoards, getHotBoardCapability } from '@/services/hotboards'
import {
  ensureWorkspace,
  exportBackupSnapshot,
  formatNow,
  hydrateWorkspaceFromCloudRecord,
  importBackupSnapshot,
  readWorkspace,
  resetWorkspaceStorage,
  writeWorkspace,
} from '@/services/storage'

const HOT_NOTE_TAG = 'hot-saved'
const HOT_QUEUE_STATUS = ['saved', 'reading', 'processed', 'archived']

function buildStats(workspace) {
  const activeTasks = workspace.tasks.filter((item) => !item.archived)
  const activeNotes = workspace.notes.filter((item) => !item.archived)
  const activeSavedHot = (workspace.savedHotItems || []).filter((item) => item.status !== 'archived')
  const totalTasks = activeTasks.length
  const doneTasks = activeTasks.filter((item) => item.done).length
  const noteCount = activeNotes.length
  const pinnedCount = activeNotes.filter((item) => item.pinned).length
  const boardCount = workspace.hotBoards.length
  const openHighPriority = activeTasks.filter((item) => !item.done && item.priority === 'P0').length

  workspace.stats = [
    {
      label: 'Tasks',
      value: String(totalTasks),
      detail: `${openHighPriority} high priority still open`,
      tone: 'metric-warm',
    },
    {
      label: 'Done Rate',
      value: `${totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0}%`,
      detail: `${doneTasks} tasks completed`,
      tone: 'metric-green',
    },
    {
      label: 'Notes',
      value: String(noteCount),
      detail: `${pinnedCount} pinned`,
      tone: 'metric-ink',
    },
    {
      label: 'Hot Boards',
      value: String(boardCount),
      detail: `${activeSavedHot.length} items in reading queue`,
      tone: 'metric-rose',
    },
  ]
}

function syncWorkspaceSummary(workspace) {
  buildStats(workspace)
  return workspace
}

function prependActivity(workspace, label) {
  workspace.sync.activity.unshift({
    id: `activity-${Date.now()}`,
    label,
    at: formatNow(),
  })
  workspace.sync.activity = workspace.sync.activity.slice(0, 20)
}

function applyCloudCapability(workspace) {
  const capability = getCloudbaseCapability()
  workspace.sync.cloud = {
    ...workspace.sync.cloud,
    configured: capability.enabled,
    supported: capability.supported,
    envId: capability.envId,
    collection: capability.collection,
  }
  return syncWorkspaceSummary(workspace)
}

function commitWorkspace(workspace) {
  return writeWorkspace(syncWorkspaceSummary(workspace))
}

function syncTaskOrder(tasks = []) {
  tasks.forEach((task, index) => {
    task.sortOrder = index
  })
}

function touchTask(task, patch = {}) {
  const stamp = formatNow()
  const done = Object.prototype.hasOwnProperty.call(patch, 'done') ? Boolean(patch.done) : task.done
  const archived = Object.prototype.hasOwnProperty.call(patch, 'archived') ? Boolean(patch.archived) : task.archived

  Object.assign(task, patch, {
    updatedAtAt: stamp,
    completedAt: done ? patch.completedAt || task.completedAt || stamp : '',
    archivedAt: archived ? patch.archivedAt || task.archivedAt || stamp : '',
  })

  if (!done) {
    task.completedAt = ''
  }

  if (!archived) {
    task.archivedAt = ''
  }
}

function touchNote(note, patch = {}) {
  const stamp = formatNow()
  const pinned = Object.prototype.hasOwnProperty.call(patch, 'pinned') ? Boolean(patch.pinned) : note.pinned
  const archived = Object.prototype.hasOwnProperty.call(patch, 'archived') ? Boolean(patch.archived) : note.archived

  Object.assign(note, patch, {
    updatedAt: 'Just now',
    updatedAtAt: stamp,
    pinnedAt: pinned ? patch.pinnedAt || note.pinnedAt || stamp : '',
    archivedAt: archived ? patch.archivedAt || note.archivedAt || stamp : '',
  })

  if (!pinned) {
    note.pinnedAt = ''
  }

  if (!archived) {
    note.archivedAt = ''
  }
}

function touchSavedHotItem(savedItem, patch = {}) {
  const stamp = formatNow()
  const nextStatus = HOT_QUEUE_STATUS.includes(patch.status) ? patch.status : savedItem.status

  Object.assign(savedItem, patch, {
    status: nextStatus,
    updatedAt: stamp,
    processedAt: nextStatus === 'processed' ? patch.processedAt || savedItem.processedAt || stamp : '',
  })

  if (nextStatus !== 'processed') {
    savedItem.processedAt = ''
  }
}

function createTaskDraft(payload = {}) {
  const stamp = formatNow()

  return {
    id: `task-${Date.now()}`,
    title: String(payload.title || '').trim(),
    area: String(payload.area || 'Workspace').trim() || 'Workspace',
    due: String(payload.due || 'Backlog').trim() || 'Backlog',
    remindAt: String(payload.remindAt || '').trim(),
    priority: String(payload.priority || 'P1').trim().toUpperCase() || 'P1',
    done: false,
    archived: false,
    createdAt: stamp,
    updatedAtAt: stamp,
    completedAt: '',
    archivedAt: '',
    sortOrder: 0,
    source: 'manual',
  }
}

function createNoteDraft(payload = {}, source = 'manual') {
  const stamp = formatNow()

  return {
    id: `note-${Date.now()}`,
    title: String(payload.title || '').trim(),
    excerpt: String(payload.excerpt || '').trim(),
    tags: Array.isArray(payload.tags) ? payload.tags.filter(Boolean) : [],
    updatedAt: 'Just now',
    updatedAtAt: stamp,
    createdAt: stamp,
    pinned: Boolean(payload.pinned),
    archived: false,
    archivedAt: '',
    pinnedAt: payload.pinned ? stamp : '',
    source,
  }
}

function createSavedHotDraft(board, item, noteId = '', noteTitle = '') {
  const stamp = formatNow()

  return {
    id: `saved-hot-${Date.now()}`,
    boardId: String(board?.id || 'network'),
    boardTitle: String(board?.title || 'Hot board'),
    title: String(item?.title || '').trim(),
    heat: String(item?.heat || '').trim(),
    digest: String(item?.digest || '').trim(),
    url: String(item?.url || '').trim(),
    noteId,
    noteTitle,
    status: 'saved',
    savedAt: stamp,
    updatedAt: stamp,
    processedAt: '',
  }
}

function ensureSavedHotItems(workspace) {
  if (!Array.isArray(workspace.savedHotItems)) {
    workspace.savedHotItems = []
  }

  return workspace.savedHotItems
}

function markCloudError(workspace, message) {
  workspace.sync.cloud.connected = false
  workspace.sync.cloud.lastError = message
  workspace.sync.status = message
  prependActivity(workspace, `CloudBase error: ${message}`)
  return commitWorkspace(workspace)
}

function markCloudSuccess(workspace, cloudPatch, status, activityLabel) {
  workspace.sync.cloud = {
    ...workspace.sync.cloud,
    lastError: '',
    ...cloudPatch,
  }
  workspace.sync.status = status
  workspace.sync.lastSyncAt = formatNow()
  prependActivity(workspace, activityLabel)
  return commitWorkspace(workspace)
}

function createHotItemExcerpt(board, item) {
  const excerptParts = []

  if (item?.digest) {
    excerptParts.push(String(item.digest).trim())
  }

  if (item?.heat) {
    excerptParts.push(`Heat: ${String(item.heat).trim()}`)
  }

  if (item?.url) {
    excerptParts.push(`Source: ${String(item.url).trim()}`)
  }

  return excerptParts.filter(Boolean).join('\n') || `${board?.title || 'Hot board'} save`
}

export function getWorkspaceSnapshot() {
  const workspace = ensureWorkspace()
  return commitWorkspace(applyCloudCapability(workspace))
}

export function getHotBoardsSnapshot() {
  const workspace = getWorkspaceSnapshot()
  const capability = getHotBoardCapability()

  return {
    boards: workspace.hotBoards,
    capability,
  }
}

export function getSavedHotItemsSnapshot() {
  const workspace = getWorkspaceSnapshot()
  return workspace.savedHotItems || []
}

export function updateProductProfile(payload = {}) {
  const workspace = applyCloudCapability(readWorkspace())
  const name = String(payload.name || '').trim()

  if (name) {
    workspace.product.name = name
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'slogan')) {
    workspace.product.slogan = String(payload.slogan || '').trim()
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'summary')) {
    workspace.product.summary = String(payload.summary || '').trim()
  }

  if (Array.isArray(payload.focusBlocks)) {
    workspace.focusBlocks = payload.focusBlocks.filter(Boolean)
  }

  workspace.sync.pendingChanges += 1
  workspace.sync.status = 'Workspace profile updated'
  workspace.sync.lastSyncAt = formatNow()
  prependActivity(workspace, `Updated workspace profile: ${workspace.product.name}`)

  return commitWorkspace(workspace)
}

export function exportWorkspaceBackup() {
  const workspace = getWorkspaceSnapshot()
  const backup = exportBackupSnapshot()

  return {
    filename: `planflow-backup-${formatNow().replace(/[:\s]/g, '-').replace(/-+/g, '-')}.json`,
    text: JSON.stringify(backup, null, 2),
    summary: workspace.sync.repository,
  }
}

export function importWorkspaceBackup(raw) {
  const workspace = applyCloudCapability(importBackupSnapshot(raw))
  workspace.sync.pendingChanges = 0
  workspace.sync.status = 'Backup imported into local repository'
  workspace.sync.lastSyncAt = formatNow()
  prependActivity(workspace, 'Imported backup into local repository')
  return commitWorkspace(workspace)
}

export function resetWorkspace() {
  const workspace = applyCloudCapability(resetWorkspaceStorage())
  workspace.sync.pendingChanges = 0
  workspace.sync.status = 'Workspace reset to default state'
  workspace.sync.lastSyncAt = formatNow()
  prependActivity(workspace, 'Reset local workspace')
  return commitWorkspace(workspace)
}

export function createTask(payload) {
  const workspace = applyCloudCapability(readWorkspace())
  const title = String(payload.title || '').trim()

  if (!title) {
    return commitWorkspace(workspace)
  }

  workspace.tasks.unshift(createTaskDraft(payload))
  syncTaskOrder(workspace.tasks)
  workspace.sync.pendingChanges += 1
  workspace.sync.status = 'Task created locally and queued for sync'
  workspace.sync.lastSyncAt = formatNow()
  prependActivity(workspace, `Created task: ${title}`)

  return commitWorkspace(workspace)
}

export function updateTask(taskId, payload) {
  const workspace = applyCloudCapability(readWorkspace())
  const task = workspace.tasks.find((item) => item.id === taskId)

  if (!task) {
    return commitWorkspace(workspace)
  }

  const title = String(payload.title || '').trim()

  if (!title) {
    return commitWorkspace(workspace)
  }

  touchTask(task, {
    title,
    area: String(payload.area || task.area || 'Workspace').trim() || 'Workspace',
    due: String(payload.due || task.due || 'Backlog').trim() || 'Backlog',
    remindAt: String(payload.remindAt ?? task.remindAt ?? '').trim(),
    priority: String(payload.priority || task.priority || 'P1').trim().toUpperCase() || 'P1',
  })
  workspace.sync.pendingChanges += 1
  workspace.sync.status = 'Task updated and waiting for sync'
  workspace.sync.lastSyncAt = formatNow()
  prependActivity(workspace, `Updated task: ${task.title}`)

  return commitWorkspace(workspace)
}

export function moveTask(taskId, direction = 'up') {
  const workspace = applyCloudCapability(readWorkspace())
  const index = workspace.tasks.findIndex((item) => item.id === taskId)

  if (index === -1) {
    return commitWorkspace(workspace)
  }

  const targetIndex = direction === 'up' ? index - 1 : index + 1

  if (targetIndex < 0 || targetIndex >= workspace.tasks.length) {
    return commitWorkspace(workspace)
  }

  const [task] = workspace.tasks.splice(index, 1)
  workspace.tasks.splice(targetIndex, 0, task)
  syncTaskOrder(workspace.tasks)
  touchTask(task)
  workspace.sync.pendingChanges += 1
  workspace.sync.status = 'Task order changed and waiting for sync'
  workspace.sync.lastSyncAt = formatNow()
  prependActivity(workspace, `Reordered task: ${task.title}`)

  return commitWorkspace(workspace)
}

export function removeTask(taskId) {
  const workspace = applyCloudCapability(readWorkspace())
  const index = workspace.tasks.findIndex((item) => item.id === taskId)

  if (index === -1) {
    return commitWorkspace(workspace)
  }

  const [removed] = workspace.tasks.splice(index, 1)
  syncTaskOrder(workspace.tasks)
  workspace.sync.pendingChanges += 1
  workspace.sync.status = 'Task deleted locally'
  prependActivity(workspace, `Deleted task: ${removed.title}`)

  return commitWorkspace(workspace)
}

export function setTaskArchived(taskId, archived = true) {
  const workspace = applyCloudCapability(readWorkspace())
  const task = workspace.tasks.find((item) => item.id === taskId)

  if (!task) {
    return commitWorkspace(workspace)
  }

  touchTask(task, { archived })
  workspace.sync.pendingChanges += 1
  workspace.sync.status = archived ? 'Task archived' : 'Task restored'
  workspace.sync.lastSyncAt = formatNow()
  prependActivity(workspace, `${archived ? 'Archived' : 'Restored'} task: ${task.title}`)

  return commitWorkspace(workspace)
}

export function bulkUpdateTasks(taskIds = [], action = 'complete') {
  const workspace = applyCloudCapability(readWorkspace())
  const ids = new Set(taskIds)
  const targets = workspace.tasks.filter((item) => ids.has(item.id))

  if (!targets.length) {
    return commitWorkspace(workspace)
  }

  if (action === 'complete') {
    targets.forEach((task) => touchTask(task, { done: true }))
  } else if (action === 'activate') {
    targets.forEach((task) => touchTask(task, { done: false, archived: false }))
  } else if (action === 'archive') {
    targets.forEach((task) => touchTask(task, { archived: true }))
  } else if (action === 'restore') {
    targets.forEach((task) => touchTask(task, { archived: false }))
  } else if (action === 'delete') {
    workspace.tasks = workspace.tasks.filter((item) => !ids.has(item.id))
  }

  syncTaskOrder(workspace.tasks)
  workspace.sync.pendingChanges += Math.max(1, targets.length)
  workspace.sync.status = `Task batch action completed: ${action}`
  workspace.sync.lastSyncAt = formatNow()
  prependActivity(workspace, `Batch task action ${action} on ${targets.length} items`)

  return commitWorkspace(workspace)
}

export function toggleTaskStatus(taskId) {
  const workspace = applyCloudCapability(readWorkspace())
  const task = workspace.tasks.find((item) => item.id === taskId)

  if (!task) {
    return commitWorkspace(workspace)
  }

  touchTask(task, { done: !task.done })
  workspace.sync.pendingChanges = task.done
    ? Math.max(0, workspace.sync.pendingChanges - 1)
    : workspace.sync.pendingChanges + 1
  workspace.sync.status = 'Task status updated'
  workspace.sync.lastSyncAt = formatNow()
  prependActivity(workspace, `${task.done ? 'Completed' : 'Reopened'} task: ${task.title}`)

  return commitWorkspace(workspace)
}

export function createNote(payload) {
  const workspace = applyCloudCapability(readWorkspace())
  const title = String(payload.title || '').trim()
  const excerpt = String(payload.excerpt || '').trim()

  if (!title || !excerpt) {
    return commitWorkspace(workspace)
  }

  workspace.notes.unshift(createNoteDraft(payload))
  workspace.sync.pendingChanges += 1
  workspace.sync.status = 'Note created locally and queued for sync'
  prependActivity(workspace, `Created note: ${title}`)

  return commitWorkspace(workspace)
}

export function saveHotItemToNotes(board, item) {
  const workspace = applyCloudCapability(readWorkspace())
  const title = String(item?.title || '').trim()

  if (!title) {
    return commitWorkspace(workspace)
  }

  const savedHotItems = ensureSavedHotItems(workspace)
  const existingNote = workspace.notes.find((note) =>
    note.title === title
      && !note.archived
      && Array.isArray(note.tags)
      && note.tags.some((tag) => tag === HOT_NOTE_TAG || tag === '热榜收藏' || tag === '鐑鏀惰棌'),
  )
  const existingSavedItem = savedHotItems.find((saved) => saved.title === title)

  let note = existingNote

  if (note) {
    const nextTags = Array.from(new Set([...(note.tags || []), HOT_NOTE_TAG, '热榜收藏']))
    touchNote(note, {
      pinned: true,
      archived: false,
      tags: nextTags,
      excerpt: createHotItemExcerpt(board, item),
    })
  } else {
    note = createNoteDraft(
      {
        title,
        excerpt: createHotItemExcerpt(board, item),
        tags: [HOT_NOTE_TAG, '热榜收藏', board?.title || 'Hot board'],
        pinned: true,
      },
      'hot-board',
    )
    workspace.notes.unshift(note)
  }

  if (existingSavedItem) {
    touchSavedHotItem(existingSavedItem, {
      boardId: String(board?.id || existingSavedItem.boardId),
      boardTitle: String(board?.title || existingSavedItem.boardTitle),
      title,
      heat: String(item?.heat || existingSavedItem.heat || '').trim(),
      digest: String(item?.digest || existingSavedItem.digest || '').trim(),
      url: String(item?.url || existingSavedItem.url || '').trim(),
      noteId: note.id,
      noteTitle: note.title,
      status: existingSavedItem.status === 'archived' ? 'saved' : existingSavedItem.status,
    })
  } else {
    savedHotItems.unshift(createSavedHotDraft(board, item, note.id, note.title))
  }

  workspace.sync.pendingChanges += 1
  workspace.sync.status = 'Hot board item saved into reading queue and notes'
  prependActivity(workspace, `Saved hot item: ${title}`)

  return commitWorkspace(workspace)
}

export function updateSavedHotItemStatus(itemId, status = 'saved') {
  const workspace = applyCloudCapability(readWorkspace())
  const savedItem = ensureSavedHotItems(workspace).find((item) => item.id === itemId)

  if (!savedItem || !HOT_QUEUE_STATUS.includes(status)) {
    return commitWorkspace(workspace)
  }

  touchSavedHotItem(savedItem, { status })
  workspace.sync.pendingChanges += 1
  workspace.sync.status = `Reading queue status updated: ${status}`
  prependActivity(workspace, `Reading queue item ${savedItem.title} -> ${status}`)

  return commitWorkspace(workspace)
}

export function removeSavedHotItem(itemId) {
  const workspace = applyCloudCapability(readWorkspace())
  const savedHotItems = ensureSavedHotItems(workspace)
  const index = savedHotItems.findIndex((item) => item.id === itemId)

  if (index === -1) {
    return commitWorkspace(workspace)
  }

  const [removed] = savedHotItems.splice(index, 1)
  workspace.sync.pendingChanges += 1
  workspace.sync.status = 'Reading queue item removed'
  prependActivity(workspace, `Removed reading queue item: ${removed.title}`)

  return commitWorkspace(workspace)
}

export function updateNote(noteId, payload) {
  const workspace = applyCloudCapability(readWorkspace())
  const note = workspace.notes.find((item) => item.id === noteId)

  if (!note) {
    return commitWorkspace(workspace)
  }

  const title = String(payload.title || '').trim()
  const excerpt = String(payload.excerpt || '').trim()

  if (!title || !excerpt) {
    return commitWorkspace(workspace)
  }

  touchNote(note, {
    title,
    excerpt,
    tags: Array.isArray(payload.tags) ? payload.tags.filter(Boolean) : note.tags,
  })
  workspace.sync.pendingChanges += 1
  workspace.sync.status = 'Note updated and waiting for sync'
  prependActivity(workspace, `Updated note: ${note.title}`)

  return commitWorkspace(workspace)
}

export function deleteNote(noteId) {
  const workspace = applyCloudCapability(readWorkspace())
  const index = workspace.notes.findIndex((item) => item.id === noteId)

  if (index === -1) {
    return commitWorkspace(workspace)
  }

  const [removed] = workspace.notes.splice(index, 1)
  ensureSavedHotItems(workspace).forEach((item) => {
    if (item.noteId === removed.id) {
      item.noteId = ''
      item.noteTitle = ''
      item.updatedAt = formatNow()
    }
  })
  workspace.sync.pendingChanges += 1
  workspace.sync.status = 'Note deleted locally'
  prependActivity(workspace, `Deleted note: ${removed.title}`)

  return commitWorkspace(workspace)
}

export function setNoteArchived(noteId, archived = true) {
  const workspace = applyCloudCapability(readWorkspace())
  const note = workspace.notes.find((item) => item.id === noteId)

  if (!note) {
    return commitWorkspace(workspace)
  }

  touchNote(note, { archived })
  workspace.sync.pendingChanges += 1
  workspace.sync.status = archived ? 'Note archived' : 'Note restored'
  prependActivity(workspace, `${archived ? 'Archived' : 'Restored'} note: ${note.title}`)

  return commitWorkspace(workspace)
}

export function bulkUpdateNotes(noteIds = [], action = 'pin') {
  const workspace = applyCloudCapability(readWorkspace())
  const ids = new Set(noteIds)
  const targets = workspace.notes.filter((item) => ids.has(item.id))

  if (!targets.length) {
    return commitWorkspace(workspace)
  }

  if (action === 'pin') {
    targets.forEach((note) => touchNote(note, { pinned: true, archived: false }))
  } else if (action === 'unpin') {
    targets.forEach((note) => touchNote(note, { pinned: false }))
  } else if (action === 'archive') {
    targets.forEach((note) => touchNote(note, { archived: true }))
  } else if (action === 'restore') {
    targets.forEach((note) => touchNote(note, { archived: false }))
  } else if (action === 'delete') {
    workspace.notes = workspace.notes.filter((item) => !ids.has(item.id))
  }

  workspace.sync.pendingChanges += Math.max(1, targets.length)
  workspace.sync.status = `Note batch action completed: ${action}`
  prependActivity(workspace, `Batch note action ${action} on ${targets.length} items`)

  return commitWorkspace(workspace)
}

export function toggleNotePin(noteId) {
  const workspace = applyCloudCapability(readWorkspace())
  const note = workspace.notes.find((item) => item.id === noteId)

  if (!note) {
    return commitWorkspace(workspace)
  }

  touchNote(note, { pinned: !note.pinned })
  workspace.sync.pendingChanges += 1
  workspace.sync.status = 'Note pin state updated'
  prependActivity(workspace, `${note.pinned ? 'Pinned' : 'Unpinned'} note: ${note.title}`)

  return commitWorkspace(workspace)
}

export async function refreshHotBoards() {
  const workspace = applyCloudCapability(readWorkspace())
  const capability = getHotBoardCapability()

  if (!capability.configured) {
    workspace.hotBoards = workspace.hotBoards.map((board) => ({
      ...board,
      updatedAt: 'Local sample data',
      mode: 'mock',
      statusNote: capability.reason,
    }))
    prependActivity(workspace, 'Hot boards remain on sample data')
    return commitWorkspace(workspace)
  }

  try {
    const { boards, strategyUsed } = await fetchLiveHotBoards()
    workspace.hotBoards = boards
    prependActivity(workspace, `Hot boards refreshed via ${strategyUsed}`)
    return commitWorkspace(workspace)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Hot board refresh failed'
    workspace.hotBoards = workspace.hotBoards.map((board) => ({
      ...board,
      mode: 'mock',
      statusNote: `Refresh failed, local data kept: ${message}`,
    }))
    prependActivity(workspace, `Hot board refresh failed: ${message}`)
    return commitWorkspace(workspace)
  }
}

export function simulateSync() {
  const workspace = applyCloudCapability(readWorkspace())
  workspace.sync.lastSyncAt = formatNow()
  workspace.sync.pendingChanges = 0
  workspace.sync.status = 'Local state marked as synced'
  prependActivity(workspace, 'Ran local sync simulation')
  return commitWorkspace(workspace)
}

export async function connectCloudWorkspace() {
  const workspace = applyCloudCapability(readWorkspace())

  if (!workspace.sync.cloud.supported || !workspace.sync.cloud.configured) {
    const message = getCloudbaseCapability().reason
    workspace.sync.status = message
    workspace.sync.cloud.lastError = message
    return commitWorkspace(workspace)
  }

  try {
    const { user, capability } = await connectCloudbaseSession()
    return markCloudSuccess(
      workspace,
      {
        connected: true,
        provider: 'anonymous',
        userId: user.uid,
        envId: capability.envId,
        collection: capability.collection,
      },
      'CloudBase connected',
      `Connected CloudBase session: ${user.uid}`,
    )
  } catch (error) {
    return markCloudError(workspace, getCloudErrorMessage(error))
  }
}

export async function pushWorkspaceToCloud() {
  const workspace = applyCloudCapability(readWorkspace())

  try {
    const { user, capability } = await pushWorkspaceRecord(workspace)
    workspace.sync.pendingChanges = 0
    workspace.sync.cloud.lastPushedAt = formatNow()

    return markCloudSuccess(
      workspace,
      {
        connected: true,
        provider: 'anonymous',
        userId: user.uid,
        envId: capability.envId,
        collection: capability.collection,
        lastPushedAt: workspace.sync.cloud.lastPushedAt,
      },
      'Repository pushed to CloudBase',
      'Pushed repository to CloudBase',
    )
  } catch (error) {
    return markCloudError(workspace, getCloudErrorMessage(error))
  }
}

export async function pullWorkspaceFromCloud() {
  const localWorkspace = applyCloudCapability(readWorkspace())

  try {
    const { record, user, capability } = await pullWorkspaceRecord()

    if (!record?.repository && !record?.workspace) {
      localWorkspace.sync.status = 'No remote workspace found yet'
      localWorkspace.sync.cloud.connected = true
      localWorkspace.sync.cloud.userId = user.uid
      localWorkspace.sync.cloud.lastError = ''
      prependActivity(localWorkspace, 'CloudBase has no repository yet')
      return commitWorkspace(localWorkspace)
    }

    const remoteWorkspace = applyCloudCapability(hydrateWorkspaceFromCloudRecord(record))
    remoteWorkspace.sync.pendingChanges = 0
    remoteWorkspace.sync.cloud = {
      ...remoteWorkspace.sync.cloud,
      connected: true,
      provider: 'anonymous',
      userId: user.uid,
      envId: capability.envId,
      collection: capability.collection,
      lastPulledAt: formatNow(),
      lastError: '',
    }
    remoteWorkspace.sync.status = 'Latest repository pulled from CloudBase'
    remoteWorkspace.sync.lastSyncAt = formatNow()
    prependActivity(remoteWorkspace, 'Pulled repository from CloudBase')

    return commitWorkspace(remoteWorkspace)
  } catch (error) {
    return markCloudError(localWorkspace, getCloudErrorMessage(error))
  }
}
