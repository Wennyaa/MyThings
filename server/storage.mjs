import { randomUUID } from 'node:crypto'
import { linkSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const MAX_BYTES = 16 * 1024 * 1024
const RECENT_COPIES = 30
const ACTIVE_DAYS = 30
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

class StorageError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function checkOrigin(req) {
  const { host, origin, 'sec-fetch-site': site } = req.headers
  const scheme = req.socket.encrypted ? 'https' : 'http'
  // 同一台电脑上不同端口的网站也不应能读写待办。
  if (
    !LOOPBACK.has(req.socket.remoteAddress) ||
    !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) ||
    (origin !== undefined && origin !== `${scheme}://${host}`) ||
    (site && site !== 'same-origin' && site !== 'none')
  ) {
    throw new StorageError(403, '仅允许从本机的 MyThings 页面访问数据')
  }
}

function validState(value) {
  return (
    Number.isSafeInteger(value?.revision) &&
    value.revision >= 0 &&
    value.data?.version === 1 &&
    Array.isArray(value.data.items) &&
    Array.isArray(value.data.board)
  )
}

function decode(bytes) {
  // 损坏的中文字符也要拒绝，不能静默替换为 U+FFFD 再覆盖保存。
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    return null
  }
}

async function parseBody(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new StorageError(415, '需要 JSON 格式的请求')
  }
  const chunks = []
  let size = 0
  // 不依赖 Content-Length，分块请求超过上限也不能继续占用内存。
  for await (const chunk of req) {
    size += chunk.length
    if (size <= MAX_BYTES) chunks.push(chunk)
  }
  if (size > MAX_BYTES) throw new StorageError(413, '数据超过 16 MiB，无法保存')

  const value = decode(Buffer.concat(chunks))
  if (!validState(value)) throw new StorageError(400, '数据格式或版本无效')
  return value
}

function revisions(dir) {
  try {
    return readdirSync(dir)
      .filter((name) => /^[1-9]\d*\.json$/.test(name))
      .map((name) => Number(name.slice(0, -5)))
      .sort((a, b) => b - a)
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
}

const fileOf = (dir, revision) => join(dir, `${revision}.json`)

function readVersion(dir, revision) {
  if (revision === undefined) return { revision: 0, data: null }
  // 当前文件损坏时不能回退到空白状态，否则下一次自动保存可能掩盖损坏。
  const value = decode(readFileSync(fileOf(dir, revision)))
  if (validState(value) && value.revision === revision) return value
  throw new StorageError(500, '本地数据文件损坏，已停止写入，请检查备份')
}

function backups(dir) {
  return revisions(dir)
    .slice(1)
    .map((revision) => ({
      revision,
      savedAt: statSync(fileOf(dir, revision)).mtime.toISOString(),
    }))
}

function prune(dir) {
  // 同一天的频繁操作不会挤掉之前各天的最后一份备份。
  const days = new Set()
  backups(dir).forEach(({ revision, savedAt }, i) => {
    const day = new Date(savedAt).toDateString()
    if (days.size < ACTIVE_DAYS && !days.has(day)) days.add(day)
    else if (i >= RECENT_COPIES) rmSync(fileOf(dir, revision), { force: true })
  })
}

function conflict() {
  return new StorageError(409, '其他页面已保存更新，请先导出本页数据，再刷新页面')
}

function save(dir, { revision, data }) {
  const latest = readVersion(dir, revisions(dir)[0])
  if (latest.revision !== revision) throw conflict()
  const next = revision + 1
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const temp = join(dir, `.${randomUUID()}.tmp`)
  try {
    writeFileSync(temp, JSON.stringify({ revision: next, data }), {
      flag: 'wx',
      mode: 0o600,
      flush: true,
    })
    // 只发布完整且不可覆盖的版本，旧版本直接成为备份。即使两个服务同时写入，
    // 同一版本也只有一个硬链接能创建成功，不会覆盖另一页的数据。
    linkSync(temp, fileOf(dir, next))
  } catch (error) {
    if (error.code === 'EEXIST') throw conflict()
    throw error
  } finally {
    // 发布完成后的清理错误不能让客户端误以为提交失败而重试。
    try {
      rmSync(temp, { force: true })
    } catch {
      console.warn('未能清理待办临时文件')
    }
  }
  try {
    prune(dir)
  } catch {
    console.warn('未能清理旧备份，下次保存时会再次尝试')
  }
  return { revision: next }
}

function send(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(JSON.stringify(payload))
}

export function createStorageMiddleware({ dir = join(homedir(), '.mythings') } = {}) {
  const versions = join(dir, 'versions')
  return async function storage(req, res, next) {
    const path = req.url.split('?')[0]
    if (!path.startsWith('/api/')) return next()
    try {
      checkOrigin(req)
      if (path === '/api/state') {
        if (req.method === 'GET') return send(res, 200, readVersion(versions, revisions(versions)[0]))
        if (req.method === 'PUT') return send(res, 200, save(versions, await parseBody(req)))
        throw new StorageError(405, '请求方法不支持')
      }
      if (req.method !== 'GET') throw new StorageError(405, '备份仅支持读取')
      if (path === '/api/backups') return send(res, 200, { backups: backups(versions) })
      const match = path.match(/^\/api\/backups\/([1-9]\d*)$/)
      const revision = Number(match?.[1])
      if (!Number.isSafeInteger(revision) || !revisions(versions).slice(1).includes(revision)) {
        throw new StorageError(404, '找不到该备份')
      }
      return send(res, 200, readVersion(versions, revision))
    } catch (error) {
      if (error instanceof StorageError) return send(res, error.status, { error: error.message })
      return send(res, 500, { error: '本地数据读写失败，请检查磁盘空间和目录权限' })
    }
  }
}
