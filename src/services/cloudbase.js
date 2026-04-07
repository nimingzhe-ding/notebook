import {
  buildCloudRecordPayload,
  convertWorkspaceToRepository,
  extractRepositoryFromCloudRecord,
} from '@/services/repository'
import { getCurrentPlatformLabel } from '@/utils/platform'

const H5_ONLY_MESSAGE = 'CloudBase 真实同步当前先在 H5 跑通；其他端后续复用同一套数据模型和云函数接口。'

let cloudbaseAppPromise

function readCloudbaseConfig() {
  const envId = String(import.meta.env.VITE_CLOUDBASE_ENV_ID || '').trim()
  const collection = String(import.meta.env.VITE_CLOUDBASE_COLLECTION || 'planflow_workspaces').trim()

  return {
    envId,
    collection,
    enabled: Boolean(envId),
  }
}

export function getCloudbaseCapability() {
  const config = readCloudbaseConfig()

  // #ifdef H5
  return {
    ...config,
    supported: true,
    reason: config.enabled
      ? '已检测到 CloudBase 配置，可以连接云端。'
      : '未设置 VITE_CLOUDBASE_ENV_ID，当前仍使用本地模式。',
  }
  // #endif

  // #ifndef H5
  return {
    ...config,
    supported: false,
    reason: H5_ONLY_MESSAGE,
  }
  // #endif
}

function toErrorMessage(error) {
  if (error instanceof Error) {
    return error.message
  }

  return 'CloudBase 操作失败'
}

async function getCloudbaseApp() {
  const capability = getCloudbaseCapability()

  if (!capability.supported) {
    throw new Error(capability.reason)
  }

  if (!capability.enabled) {
    throw new Error('请先在 .env 中填写 VITE_CLOUDBASE_ENV_ID')
  }

  if (!cloudbaseAppPromise) {
    cloudbaseAppPromise = import('@cloudbase/js-sdk').then(({ default: cloudbase }) =>
      cloudbase.init({
        env: capability.envId,
      }),
    )
  }

  const app = await cloudbaseAppPromise

  return {
    app,
    capability,
  }
}

export async function connectCloudbaseSession() {
  const { app, capability } = await getCloudbaseApp()
  const auth = app.auth()
  let loginState = auth.hasLoginState() || (await auth.getLoginState())

  if (!loginState) {
    loginState = await auth.signInAnonymously()
  }

  const user = loginState?.user || (await auth.getCurrentUser())

  if (!user?.uid) {
    throw new Error('CloudBase 已连接，但没有拿到有效的用户 UID')
  }

  return {
    app,
    auth,
    user,
    capability,
  }
}

export async function callCloudFunction(name, data = {}) {
  const { app } = await connectCloudbaseSession()
  const response = await app.callFunction({
    name,
    data,
    parse: true,
  })

  return response?.result ?? response
}

export async function pullWorkspaceRecord() {
  const { app, user, capability } = await connectCloudbaseSession()
  const db = app.database()
  const result = await db.collection(capability.collection).where({ _id: user.uid }).limit(1).get()
  const rawRecord = Array.isArray(result.data) ? result.data[0] : null
  const record = rawRecord
    ? {
        ...rawRecord,
        repository: extractRepositoryFromCloudRecord(rawRecord),
      }
    : null

  return {
    record,
    user,
    capability,
  }
}

export async function pushWorkspaceRecord(workspace) {
  const { app, user, capability } = await connectCloudbaseSession()
  const db = app.database()
  const repository = convertWorkspaceToRepository(workspace)
  const payload = {
    _id: user.uid,
    ...buildCloudRecordPayload(repository, {
      updatedBy: getCurrentPlatformLabel(),
    }),
    legacyWorkspace: {
      product: workspace.product,
      focusBlocks: workspace.focusBlocks,
      roadmap: workspace.roadmap,
      tasks: workspace.tasks,
      notes: workspace.notes,
      hotBoards: workspace.hotBoards,
      sync: workspace.sync,
    },
  }

  await db.collection(capability.collection).doc(user.uid).set(payload)

  return {
    record: payload,
    user,
    capability,
  }
}

export function getCloudErrorMessage(error) {
  return toErrorMessage(error)
}
