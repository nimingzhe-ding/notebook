const https = require('node:https')

const TIANAPI_BASE = 'https://apis.tianapi.com'

const BOARD_CATALOG = {
  weibo: {
    id: 'weibo',
    title: '微博热搜',
    refreshPolicy: '建议 5 分钟缓存',
    path: '/weibohot/index',
  },
  baidu: {
    id: 'baidu',
    title: '百度热搜',
    refreshPolicy: '建议 10 分钟缓存',
    path: '/nethot/index',
  },
  network: {
    id: 'network',
    title: '全网热榜',
    refreshPolicy: '建议 15 分钟缓存',
    path: '/networkhot/index',
  },
}

function requestJson(path, params) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${TIANAPI_BASE}${path}`)

    Object.entries(params).forEach(([key, value]) => {
      url.searchParams.set(key, String(value))
    })

    https
      .get(url, (response) => {
        let raw = ''
        response.on('data', (chunk) => {
          raw += chunk
        })
        response.on('end', () => {
          try {
            resolve(JSON.parse(raw || '{}'))
          } catch (error) {
            reject(error)
          }
        })
      })
      .on('error', reject)
  })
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
      rank: index + 1,
      title: getTitle(raw),
      heat: String(getHeat(raw) || ''),
      digest: String(getDigest(raw) || ''),
      url: getUrl(raw),
    }))
    .filter((item) => item.title)
}

function clampLimit(limit) {
  const num = Number(limit || 8)
  if (!Number.isFinite(num)) {
    return 8
  }
  return Math.max(1, Math.min(20, Math.floor(num)))
}

async function fetchBoard(board, apiKey, limit, functionName) {
  const payload = await requestJson(board.path, {
    key: apiKey,
    num: limit,
  })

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
    route: `cloudfunction:${functionName}/${board.id}`,
    upstream: `${TIANAPI_BASE}${board.path}`,
    updatedAt: new Date().toISOString(),
    mode: 'live',
    statusNote: '数据来自 CloudBase 云函数代理，前端不直接暴露第三方 Key。',
    items,
  }
}

exports.main = async (event = {}, context = {}) => {
  const apiKey = process.env.TIANAPI_KEY || process.env.VITE_TIANAPI_KEY || ''
  const source = event.source || 'all'
  const limit = clampLimit(event.limit)
  const functionName = process.env.TCB_FUNC_NAME || context?.function_name || 'hotProxy'

  if (!apiKey) {
    return {
      ok: false,
      message: '云函数缺少 TIANAPI_KEY 环境变量',
      boards: [],
    }
  }

  const sources = source === 'all'
    ? Object.keys(BOARD_CATALOG)
    : [source]

  const invalid = sources.find((item) => !BOARD_CATALOG[item])

  if (invalid) {
    return {
      ok: false,
      message: `不支持的热榜来源：${invalid}`,
      boards: [],
    }
  }

  try {
    const boards = await Promise.all(
      sources.map((item) => fetchBoard(BOARD_CATALOG[item], apiKey, limit, functionName)),
    )

    return {
      ok: true,
      provider: 'cloudbase-function',
      updatedAt: new Date().toISOString(),
      boards,
    }
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : '云函数热榜抓取失败',
      boards: [],
    }
  }
}
