import { useEffect, useState, useSyncExternalStore } from 'react'
import { parseData, restoreDue, type Data } from './model.ts'

type Backup = { revision: number; savedAt: string }
type Snapshot = {
  data: Data | null
  status: 'loading' | 'saved' | 'saving' | 'error' | 'conflict'
  error: string
  undoLabel: string
}

class Conflict extends Error {}

async function request(path: string, options?: RequestInit) {
  const response = await fetch('/api/' + path, {
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    ...options,
  }).catch(() => {
    throw new Error('无法连接本地服务，请检查服务是否正在运行')
  })
  if (response.status === 409) throw new Conflict('其他页面已保存修改，请先导出本页数据，再重新加载')
  const result = await response.json().catch(() => {
    throw new Error('本地服务返回了无效数据')
  })
  if (!response.ok) throw new Error(result?.error || '读写本地数据失败')
  return result
}

export async function listBackups(): Promise<Backup[]> {
  return (await request('backups')).backups
}

export async function readBackup(revision: number): Promise<Data> {
  return parseData((await request('backups/' + revision)).data)
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : '读写本地数据失败')

function createWorkspace(initial: () => Data) {
  const history: { data: Data; label: string }[] = []
  const listeners = new Set<() => void>()
  let state: Snapshot = { data: null, status: 'loading', error: '', undoLabel: '' }
  let revision = -1
  let readToken = 0
  let dirty = false
  let writing = false

  function publish(update: Partial<Snapshot>) {
    state = { ...state, ...update, undoLabel: history.at(-1)?.label ?? '' }
    listeners.forEach((listener) => listener())
  }

  // 始终只发送一个版本。请求期间的连续修改合并为下一份完整快照。
  async function save(automatic?: Data) {
    if (writing || !dirty || state.status === 'conflict') return
    let resync = false
    writing = true
    publish({ status: 'saving', error: '' })
    try {
      while (dirty) {
        const data = state.data
        const result = await request('state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ revision, data }),
        })
        if (result?.revision !== revision + 1) throw new Error('无法确认保存版本，请重试')
        revision = result.revision
        dirty = data !== state.data
      }
      publish({ status: 'saved' })
    } catch (e) {
      // 多个窗口可能同时恢复同一批到期任务。仅当没有用户编辑时，允许重新读取最新版本。
      if (e instanceof Conflict && automatic && automatic === state.data) {
        dirty = false
        resync = true
      } else {
        publish({ status: e instanceof Conflict ? 'conflict' : 'error', error: errorText(e) })
      }
    } finally {
      writing = false
    }
    if (resync) await load()
  }

  function change(next: Data, label?: string) {
    if (!state.data || next === state.data) return
    if (label) {
      history.push({ data: state.data, label })
      if (history.length > 30) history.shift()
    }
    // 本地操作优先，忽略尚未返回的后台刷新。
    readToken++
    dirty = true
    // 导入备份和撤销也可能带回过期的延后任务，统一按当前本地日期处理。
    publish({ data: restoreDue(next) })
    void save()
  }

  function undo() {
    const previous = history.pop()
    if (previous) change(previous.data)
  }

  async function load(replace = false) {
    if (writing || (dirty && !replace)) return
    const token = ++readToken
    if (!state.data) publish({ status: 'loading', error: '' })
    try {
      const result = await request('state')
      if (token !== readToken) return
      if (!Number.isSafeInteger(result?.revision) || result.revision < 0) {
        throw new Error('本地数据的版本无效')
      }
      const cached = !replace && result.revision === revision ? state.data : null
      // 仅全新工作区使用示例，解析失败时绝不以示例覆盖现有文件。
      const fresh = result.revision === 0 && result.data === null
      const loaded = cached ?? (fresh ? initial() : parseData(result.data))
      const data = restoreDue(loaded)
      revision = result.revision
      if (!cached) history.length = 0
      dirty = fresh || data !== loaded
      publish({ data, status: dirty ? 'saving' : 'saved', error: '' })
      if (dirty) void save(fresh ? undefined : data)
    } catch (e) {
      if (token !== readToken) return
      publish({ status: state.status === 'conflict' ? 'conflict' : 'error', error: errorText(e) })
    }
  }

  function watch() {
    let timer = 0
    let stopped = false
    const refresh = async () => {
      // 先同步其他窗口的操作，再处理本地跨日。后台窗口回到前台时补查。
      await load()
      if (stopped) return
      // 午夜遇到仍在保存的本地编辑时，load 会跳过，此处将到期变更并入下一次写入。
      if (state.data && writing) change(restoreDue(state.data))
      window.clearTimeout(timer)
      const nextDay = new Date()
      nextDay.setHours(24, 0, 0, 0)
      timer = window.setTimeout(refresh, Math.max(1, nextDay.getTime() - Date.now()))
    }
    const visible = () => {
      if (!document.hidden) void refresh()
    }
    const beforeLeave = (event: BeforeUnloadEvent) => {
      if (!dirty) return
      event.preventDefault()
      event.returnValue = true
    }
    void refresh()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('beforeunload', beforeLeave)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      readToken++
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('beforeunload', beforeLeave)
    }
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    watch,
    actions: {
      change,
      undo,
      retry: () => {
        if (dirty) void save()
        else void load()
      },
      reload: () => {
        void load(true)
      },
    },
  }
}

export function useWorkspace(initial: () => Data) {
  const [workspace] = useState(() => createWorkspace(initial))
  const state = useSyncExternalStore(workspace.subscribe, workspace.getSnapshot)
  useEffect(workspace.watch, [workspace])
  return { ...state, ...workspace.actions }
}
