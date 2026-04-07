import { defaultWorkspace } from '@/data/mock'

export const REPOSITORY_SCHEMA_VERSION = 3
export const REPOSITORY_STORAGE_KEY = 'planflow-repository'
export const LEGACY_WORKSPACE_STORAGE_KEY = 'planflow-workspace'

function clone(data) {
  return JSON.parse(JSON.stringify(data))
}

function pad(value) {
  return String(value).padStart(2, '0')
}

function formatDateTime(date = new Date()) {
  const year = date.getFullYear()
  const month = pad(date.getMonth() + 1)
  const day = pad(date.getDate())
  const hours = pad(date.getHours())
  const minutes = pad(date.getMinutes())
  return `${year}-${month}-${day} ${hours}:${minutes}`
}

function ensureArray(value, fallback = []) {
  return Array.isArray(value) ? value : fallback
}

function ensureString(value, fallback = '') {
  return String(value ?? fallback).trim() || fallback
}

function normalizePriority(priority) {
  const value = ensureString(priority, 'P1').toUpperCase()

  if (['P0', 'P1', 'P2', 'P3'].includes(value)) {
    return value
  }

  return 'P1'
}

function createEntityId(prefix, index) {
  return `${prefix}-${Date.now()}-${index + 1}`
}

function normalizeHotItems(items = []) {
  return ensureArray(items).map((item, index) => {
    if (typeof item === 'string') {
      return {
        rank: index + 1,
        title: item,
        heat: '',
        digest: '',
        url: '',
      }
    }

    return {
      rank: Number(item.rank || index + 1),
      title: ensureString(item.title, 'Untitled topic'),
      heat: ensureString(item.heat, ''),
      digest: ensureString(item.digest, ''),
      url: ensureString(item.url, ''),
    }
  })
}

function normalizeHotBoards(savedBoards = []) {
  if (!ensureArray(savedBoards).length) {
    return clone(defaultWorkspace.hotBoards)
  }

  return clone(defaultWorkspace.hotBoards).map((board) => {
    const saved = savedBoards.find((item) => item.id === board.id || item.title === board.title)

    if (!saved) {
      return board
    }

    return {
      ...board,
      ...saved,
      items: normalizeHotItems(saved.items || board.items),
    }
  })
}

function normalizeTask(task = {}, index = 0, fallbackStamp = formatDateTime()) {
  const updatedAtAt = ensureString(task.updatedAtAt, fallbackStamp)
  const createdAt = ensureString(task.createdAt, updatedAtAt)
  const done = Boolean(task.done)
  const archived = Boolean(task.archived)

  return {
    id: ensureString(task.id, createEntityId('task', index)),
    title: ensureString(task.title, 'Untitled task'),
    area: ensureString(task.area, 'Workspace'),
    due: ensureString(task.due, 'Backlog'),
    remindAt: ensureString(task.remindAt, ''),
    priority: normalizePriority(task.priority),
    done,
    archived,
    sortOrder: Number.isFinite(Number(task.sortOrder)) ? Number(task.sortOrder) : index,
    createdAt,
    updatedAtAt,
    completedAt: done ? ensureString(task.completedAt, updatedAtAt) : '',
    archivedAt: archived ? ensureString(task.archivedAt, updatedAtAt) : '',
    source: ensureString(task.source, 'manual'),
  }
}

function normalizeNote(note = {}, index = 0, fallbackStamp = formatDateTime()) {
  const updatedAtAt = ensureString(note.updatedAtAt, fallbackStamp)
  const createdAt = ensureString(note.createdAt, updatedAtAt)
  const archived = Boolean(note.archived)
  const pinned = Boolean(note.pinned)

  return {
    id: ensureString(note.id, createEntityId('note', index)),
    title: ensureString(note.title, 'Untitled note'),
    excerpt: ensureString(note.excerpt, ''),
    tags: ensureArray(note.tags).map((item) => ensureString(item)).filter(Boolean),
    updatedAt: ensureString(note.updatedAt, 'Just now'),
    updatedAtAt,
    createdAt,
    pinned,
    archived,
    archivedAt: archived ? ensureString(note.archivedAt, updatedAtAt) : '',
    pinnedAt: pinned ? ensureString(note.pinnedAt, updatedAtAt) : '',
    source: ensureString(note.source, 'manual'),
  }
}

function normalizeSync(sync = {}) {
  return {
    ...clone(defaultWorkspace.sync),
    ...sync,
    devices: ensureArray(sync.devices, defaultWorkspace.sync.devices),
    stack: ensureArray(sync.stack, defaultWorkspace.sync.stack),
    checklist: ensureArray(sync.checklist, defaultWorkspace.sync.checklist),
    activity: ensureArray(sync.activity, defaultWorkspace.sync.activity).slice(0, 30),
    cloud: {
      ...clone(defaultWorkspace.sync.cloud),
      ...sync.cloud,
    },
  }
}

function normalizeSavedHotItem(item = {}, index = 0, fallbackStamp = formatDateTime()) {
  const savedAt = ensureString(item.savedAt, fallbackStamp)
  const updatedAt = ensureString(item.updatedAt, savedAt)
  const status = ['saved', 'reading', 'processed', 'archived'].includes(item.status)
    ? item.status
    : 'saved'

  return {
    id: ensureString(item.id, createEntityId('saved-hot', index)),
    boardId: ensureString(item.boardId, 'network'),
    boardTitle: ensureString(item.boardTitle, 'Hot board'),
    title: ensureString(item.title, 'Untitled topic'),
    heat: ensureString(item.heat, ''),
    digest: ensureString(item.digest, ''),
    url: ensureString(item.url, ''),
    noteId: ensureString(item.noteId, ''),
    noteTitle: ensureString(item.noteTitle, ''),
    status,
    savedAt,
    updatedAt,
    processedAt: status === 'processed' ? ensureString(item.processedAt, updatedAt) : '',
  }
}

function createDefaultRepository() {
  const now = formatDateTime()

  return {
    schemaVersion: REPOSITORY_SCHEMA_VERSION,
    meta: {
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
      migratedFrom: '',
      profile: 'product',
    },
    settings: {
      product: clone(defaultWorkspace.product),
      focusBlocks: clone(defaultWorkspace.focusBlocks),
      roadmap: clone(defaultWorkspace.roadmap),
    },
    entities: {
      tasks: defaultWorkspace.tasks.map((task, index) => normalizeTask(task, index, now)),
      notes: defaultWorkspace.notes.map((note, index) => normalizeNote(note, index, now)),
      hotBoards: normalizeHotBoards(defaultWorkspace.hotBoards),
      savedHotItems: [],
    },
    sync: normalizeSync(defaultWorkspace.sync),
  }
}

export function normalizeRepository(saved = {}, options = {}) {
  const base = createDefaultRepository()
  const fallbackStamp = formatDateTime()

  const repository = {
    schemaVersion: REPOSITORY_SCHEMA_VERSION,
    meta: {
      ...base.meta,
      ...saved.meta,
      updatedAt: ensureString(saved.meta?.updatedAt, fallbackStamp),
      lastOpenedAt: ensureString(saved.meta?.lastOpenedAt, fallbackStamp),
      createdAt: ensureString(saved.meta?.createdAt, saved.meta?.updatedAt || fallbackStamp),
      migratedFrom: ensureString(saved.meta?.migratedFrom, options.migratedFrom || ''),
      profile: ensureString(saved.meta?.profile, 'product'),
    },
    settings: {
      product: {
        ...base.settings.product,
        ...saved.settings?.product,
      },
      focusBlocks: ensureArray(saved.settings?.focusBlocks, base.settings.focusBlocks),
      roadmap: ensureArray(saved.settings?.roadmap, base.settings.roadmap),
    },
    entities: {
      tasks: ensureArray(saved.entities?.tasks).map((task, index) => normalizeTask(task, index, fallbackStamp)),
      notes: ensureArray(saved.entities?.notes).map((note, index) => normalizeNote(note, index, fallbackStamp)),
      hotBoards: normalizeHotBoards(saved.entities?.hotBoards),
      savedHotItems: ensureArray(saved.entities?.savedHotItems).map((item, index) =>
        normalizeSavedHotItem(item, index, fallbackStamp),
      ),
    },
    sync: normalizeSync(saved.sync),
  }

  if (!repository.entities.tasks.length) {
    repository.entities.tasks = base.entities.tasks
  }

  if (!repository.entities.notes.length) {
    repository.entities.notes = base.entities.notes
  }

  if (!repository.entities.hotBoards.length) {
    repository.entities.hotBoards = base.entities.hotBoards
  }

  return repository
}

export function convertWorkspaceToRepository(workspace = {}, previousRepository = null) {
  const base = previousRepository ? normalizeRepository(previousRepository) : createDefaultRepository()
  const fallbackStamp = formatDateTime()

  return normalizeRepository(
    {
      ...base,
      meta: {
        ...base.meta,
        updatedAt: fallbackStamp,
        lastOpenedAt: fallbackStamp,
      },
      settings: {
        product: {
          ...base.settings.product,
          ...workspace.product,
        },
        focusBlocks: ensureArray(workspace.focusBlocks, base.settings.focusBlocks),
        roadmap: ensureArray(workspace.roadmap, base.settings.roadmap),
      },
      entities: {
        tasks: ensureArray(workspace.tasks, base.entities.tasks).map((task, index) =>
          normalizeTask(task, index, fallbackStamp),
        ),
        notes: ensureArray(workspace.notes, base.entities.notes).map((note, index) =>
          normalizeNote(note, index, fallbackStamp),
        ),
        hotBoards: normalizeHotBoards(workspace.hotBoards || base.entities.hotBoards),
        savedHotItems: ensureArray(workspace.savedHotItems, base.entities.savedHotItems).map((item, index) =>
          normalizeSavedHotItem(item, index, fallbackStamp),
        ),
      },
      sync: {
        ...base.sync,
        ...workspace.sync,
      },
    },
    {
      migratedFrom: base.meta.migratedFrom,
    },
  )
}

export function buildRepositorySummary(repository = {}) {
  const snapshot = normalizeRepository(repository)
  const activeTasks = snapshot.entities.tasks.filter((item) => !item.archived)
  const activeNotes = snapshot.entities.notes.filter((item) => !item.archived)

  return {
    schemaVersion: snapshot.schemaVersion,
    storageKey: REPOSITORY_STORAGE_KEY,
    migratedFrom: snapshot.meta.migratedFrom,
    lastOpenedAt: snapshot.meta.lastOpenedAt,
    updatedAt: snapshot.meta.updatedAt,
    taskCount: activeTasks.length,
    archivedTaskCount: snapshot.entities.tasks.length - activeTasks.length,
    noteCount: activeNotes.length,
    archivedNoteCount: snapshot.entities.notes.length - activeNotes.length,
    hotBoardCount: snapshot.entities.hotBoards.length,
    savedHotCount: snapshot.entities.savedHotItems.length,
    readingHotCount: snapshot.entities.savedHotItems.filter((item) => item.status === 'reading').length,
  }
}

export function convertRepositoryToWorkspace(repository = {}) {
  const snapshot = normalizeRepository(repository)
  const workspace = {
    ...clone(defaultWorkspace),
    product: {
      ...clone(defaultWorkspace.product),
      ...snapshot.settings.product,
    },
    focusBlocks: clone(snapshot.settings.focusBlocks),
    roadmap: clone(snapshot.settings.roadmap),
    tasks: snapshot.entities.tasks.map((task) => ({ ...task })),
    notes: snapshot.entities.notes.map((note) => ({ ...note })),
    hotBoards: snapshot.entities.hotBoards.map((board) => ({ ...board })),
    savedHotItems: snapshot.entities.savedHotItems.map((item) => ({ ...item })),
    sync: {
      ...clone(defaultWorkspace.sync),
      ...snapshot.sync,
      repository: buildRepositorySummary(snapshot),
    },
  }

  return workspace
}

export function migrateLegacyWorkspace(legacyWorkspace = {}) {
  return normalizeRepository(
    {
      settings: {
        product: legacyWorkspace.product,
        focusBlocks: legacyWorkspace.focusBlocks,
        roadmap: legacyWorkspace.roadmap,
      },
      entities: {
        tasks: legacyWorkspace.tasks,
        notes: legacyWorkspace.notes,
        hotBoards: legacyWorkspace.hotBoards,
        savedHotItems: legacyWorkspace.savedHotItems,
      },
      sync: legacyWorkspace.sync,
      meta: {
        migratedFrom: LEGACY_WORKSPACE_STORAGE_KEY,
      },
    },
    {
      migratedFrom: LEGACY_WORKSPACE_STORAGE_KEY,
    },
  )
}

export function extractRepositoryFromCloudRecord(record = {}) {
  if (record?.repository) {
    return normalizeRepository(record.repository, {
      migratedFrom: record.repository?.meta?.migratedFrom || 'cloud-record',
    })
  }

  if (record?.workspace) {
    return migrateLegacyWorkspace(record.workspace)
  }

  return createDefaultRepository()
}

export function buildCloudRecordPayload(repository, overrides = {}) {
  const snapshot = normalizeRepository(repository)

  return {
    schemaVersion: snapshot.schemaVersion,
    summary: buildRepositorySummary(snapshot),
    product: snapshot.settings.product?.name || 'PlanFlow',
    updatedAt: snapshot.meta.updatedAt,
    updatedBy: overrides.updatedBy || 'unknown',
    repository: snapshot,
  }
}

export function formatRepositoryNow(date = new Date()) {
  return formatDateTime(date)
}

export function createBackupPayload(repository) {
  const snapshot = normalizeRepository(repository)

  return {
    kind: 'planflow-backup',
    schemaVersion: snapshot.schemaVersion,
    exportedAt: formatDateTime(),
    repository: snapshot,
  }
}

export function parseBackupPayload(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid backup payload')
  }

  if (raw.kind === 'planflow-backup' && raw.repository) {
    return normalizeRepository(raw.repository, {
      migratedFrom: raw.repository?.meta?.migratedFrom || 'backup',
    })
  }

  if (raw.repository) {
    return normalizeRepository(raw.repository, {
      migratedFrom: raw.repository?.meta?.migratedFrom || 'backup',
    })
  }

  if (raw.workspace) {
    return migrateLegacyWorkspace(raw.workspace)
  }

  if (raw.entities || raw.settings) {
    return normalizeRepository(raw, {
      migratedFrom: raw.meta?.migratedFrom || 'backup',
    })
  }

  throw new Error('Unsupported backup format')
}
