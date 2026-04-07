import { callCloudFunction, getCloudbaseCapability } from '@/services/cloudbase'
import { formatNow } from '@/services/storage'

const TIANAPI_BASE = 'https://apis.tianapi.com'

const boardCatalog = [
  {
    id: 'weibo',
    title: '微博热搜',
    refreshPolicy: '建议 5 分钟缓存',
    path: '/weibohot/index',
  },
  {
    id: 'baidu',
    title: '百度热搜',
    refreshPolicy: '建议 10 分钟缓存',
    path: '/nethot/index',
  },
  {
    id: 'network',
    title: '全网热榜',
    refreshPolicy: '建议 15 分钟缓存',
    path: '/networkhot/index',
  },
]

function requestJson(url, data) {
  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method: 'GET',
      data,
      success: (response) => resolve(response),
      fail: (error) => reject(error),
    })
  })
}

function readHotApiConfig() {
  return {
    provider: 'tianapi',
    key: String(import.meta.env.VITE_TIANAPI_KEY || '').trim(),
    limit: Number(import.meta.env.VITE_TIANAPI_LIMIT || 8),
    functionName: String(import.meta.env.VITE_CLOUDFUNCTION_HOT_PROXY || 'hotProxy').trim(),
  }
}

export function getHotBoardCapability() {
  const config = readHotApiConfig()
  const cloudCapability = getCloudbaseCapability()
  const cloudFunctionReady = Boolean(cloudCapability.enabled && cloudCapability.supported && config.functionName)
  const directReady = Boolean(config.key)

  let strategy = 'mock'
  let reason = '未配置 VITE_TIANAPI_KEY，当前展示本地示例数据。'

  if (cloudFunctionReady) {
    strategy = 'cloud-function'
    reason = `已检测到 CloudBase 环境，热榜会优先通过云函数 ${config.functionName} 拉取。`
  } else if (directReady) {
    strategy = 'direct'
    reason = '当前未启用云函数代理，将直接请求 TianAPI。'
  }

  return {
    ...config,
    configured: cloudFunctionReady || directReady,
    directReady,
    cloudFunctionReady,
    strategy,
    reason,
  }
}

function getResultList(payload) {
  return payload?.result?.list
    || payload?.result?.newslist
    || payload?.result?.data
    || payload?.newslist
    || payload?.list
    || []
}

function getTitle(raw) {
  return raw.hotword || raw.keyword || raw.word || raw.title || raw.name || raw.brief || '未命名热榜'
}

function getHeat(raw) {
  return raw.hotwordnum || raw.hotnum || raw.hot || raw.score || raw.heat || raw.label_name || raw.type || ''
}

function getDigest(raw) {
  return raw.note || raw.brief || raw.digest || raw.desc || raw.category || raw.type || ''
}

function getUrl(raw) {
  return raw.url || raw.word_scheme || raw.link || raw.news_url || raw.share_url || ''
}

function normalizeItems(list = []) {
  return list
    .map((raw, index) => ({
      rank: Number(raw.rank || index + 1),
      title: getTitle(raw),
      heat: String(getHeat(raw) || ''),
      digest: String(getDigest(raw) || ''),
      url: getUrl(raw),
    }))
    .filter((item) => item.title)
}

function normalizeBoard(board) {
  return {
    ...board,
    items: normalizeItems(board.items || []),
  }
}

async function fetchTianBoard(board, config) {
  const response = await requestJson(`${TIANAPI_BASE}${board.path}`, {
    key: config.key,
    num: config.limit,
  })
  const payload = response.data || {}

  if (payload.code && payload.code !== 200) {
    throw new Error(payload.msg || `热榜接口返回异常：${payload.code}`)
  }

  const items = normalizeItems(getResultList(payload))

  if (!items.length) {
    throw new Error(`${board.title} 返回为空`)
  }

  return {
    id: board.id,
    title: board.title,
    refreshPolicy: board.refreshPolicy,
    route: `${TIANAPI_BASE}${board.path}`,
    updatedAt: formatNow(),
    mode: 'live',
    statusNote: '当前是真实接口数据，建议继续走云函数代理和缓存。',
    items,
  }
}

async function fetchViaDirectApi(capability) {
  const boards = await Promise.all(boardCatalog.map((board) => fetchTianBoard(board, capability)))

  return {
    boards,
    strategyUsed: 'direct',
  }
}

async function fetchViaCloudFunction(capability) {
  const payload = await callCloudFunction(capability.functionName, {
    source: 'all',
    limit: capability.limit,
  })

  if (!payload?.ok) {
    throw new Error(payload?.message || '云函数热榜返回异常')
  }

  return {
    boards: (payload.boards || []).map(normalizeBoard),
    strategyUsed: 'cloud-function',
  }
}

export async function fetchLiveHotBoards() {
  const capability = getHotBoardCapability()

  if (!capability.configured) {
    throw new Error(capability.reason)
  }

  if (capability.cloudFunctionReady) {
    try {
      const result = await fetchViaCloudFunction(capability)
      return {
        ...result,
        capability,
      }
    } catch (error) {
      if (!capability.directReady) {
        throw error
      }
    }
  }

  if (capability.directReady) {
    const result = await fetchViaDirectApi(capability)
    return {
      ...result,
      capability,
    }
  }

  throw new Error('热榜能力未就绪')
}
