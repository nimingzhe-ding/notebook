import {
  LEGACY_WORKSPACE_STORAGE_KEY,
  REPOSITORY_STORAGE_KEY,
  buildRepositorySummary,
  convertRepositoryToWorkspace,
  convertWorkspaceToRepository,
  createBackupPayload,
  extractRepositoryFromCloudRecord,
  formatRepositoryNow,
  migrateLegacyWorkspace,
  normalizeRepository,
  parseBackupPayload,
} from '@/services/repository'

function clone(data) {
  return JSON.parse(JSON.stringify(data))
}

function readRawStorage(key) {
  return uni.getStorageSync(key)
}

function writeRawStorage(key, value) {
  uni.setStorageSync(key, value)
  return value
}

function readStoredRepository() {
  const savedRepository = readRawStorage(REPOSITORY_STORAGE_KEY)

  if (savedRepository?.schemaVersion) {
    return normalizeRepository(savedRepository)
  }

  const legacyWorkspace = readRawStorage(LEGACY_WORKSPACE_STORAGE_KEY)

  if (legacyWorkspace) {
    const migratedRepository = migrateLegacyWorkspace(legacyWorkspace)
    writeRawStorage(REPOSITORY_STORAGE_KEY, migratedRepository)
    return migratedRepository
  }

  return null
}

export function formatNow(date = new Date()) {
  return formatRepositoryNow(date)
}

export function readRepository() {
  const repository = readStoredRepository()

  if (!repository) {
    return writeRepository(normalizeRepository())
  }

  return clone(repository)
}

export function writeRepository(repository) {
  const snapshot = normalizeRepository(clone(repository))
  snapshot.meta.updatedAt = formatNow()
  snapshot.meta.lastOpenedAt = snapshot.meta.updatedAt
  writeRawStorage(REPOSITORY_STORAGE_KEY, snapshot)
  return clone(snapshot)
}

export function readWorkspace() {
  return convertRepositoryToWorkspace(readRepository())
}

export function writeWorkspace(workspace) {
  const currentRepository = readStoredRepository()
  const nextRepository = convertWorkspaceToRepository(clone(workspace), currentRepository)
  return convertRepositoryToWorkspace(writeRepository(nextRepository))
}

export function ensureWorkspace() {
  return readWorkspace()
}

export function getRepositorySnapshot() {
  return readRepository()
}

export function getRepositoryHealth() {
  return buildRepositorySummary(readRepository())
}

export function hydrateWorkspaceFromCloudRecord(record) {
  return convertRepositoryToWorkspace(extractRepositoryFromCloudRecord(record))
}

export function exportBackupSnapshot() {
  return createBackupPayload(readRepository())
}

export function importBackupSnapshot(raw) {
  const payload = typeof raw === 'string' ? JSON.parse(raw) : raw
  const repository = parseBackupPayload(payload)
  return convertRepositoryToWorkspace(writeRepository(repository))
}

export function resetWorkspaceStorage() {
  uni.removeStorageSync(REPOSITORY_STORAGE_KEY)
  uni.removeStorageSync(LEGACY_WORKSPACE_STORAGE_KEY)
  return ensureWorkspace()
}
