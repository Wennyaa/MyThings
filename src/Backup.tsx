import { useEffect, useRef, useState } from 'react'
import { BrushCleaning, Download, History, RotateCcw, Upload } from 'lucide-react'
import { parseData, syncSpaces, type Data } from './model.ts'
import { listBackups, readBackup } from './useWorkspace.ts'
import './backup.css'

const maxBytes = 16 * 1024 * 1024
type HistoryEntry = Awaited<ReturnType<typeof listBackups>>[number]
type Preview = {
  action: '恢复' | '导入' | '清理'
  source: string
  next: Data
  current: Data
}

export function downloadData(data: Data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'MyThings-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

async function importFile(file: File): Promise<Data> {
  if (file.size > maxBytes) throw new Error('备份文件不能超过 16 MiB')
  const input = JSON.parse(await file.text())
  // 手动导出的 JSON 和自动备份目录里的版本文件都可以导入。
  const data = parseData(Number.isSafeInteger(input?.revision) ? input.data : input)
  const payload = JSON.stringify({ revision: Number.MAX_SAFE_INTEGER, data })
  if (new Blob([payload]).size > maxBytes) throw new Error('导入后的数据超过 16 MiB，无法保存')
  return data
}

function removeExamples(data: Data): Data {
  const byId = new Map(data.items.map((item) => [item.id, item]))
  const keep = new Set<string>()
  // 示例主题可能承载真实工作。保留这些主题的完整路径，并将其转成普通条目。
  for (const item of data.items) {
    if (item.example) continue
    let id: string | null = item.id
    while (id && id !== 'inbox' && !keep.has(id)) {
      keep.add(id)
      id = byId.get(id)?.parent ?? null
    }
  }
  const items = data.items
    .filter((item) => keep.has(item.id))
    .map((item) => (item.example ? { ...item, example: false } : item))
  const board = data.board.filter((id) => id === null || keep.has(id))
  while (board.at(-1) === null) board.pop()
  const collapsed = data.collapsed.filter((id) => keep.has(id))
  return syncSpaces({ ...data, items, board, collapsed })
}

function when(entry: HistoryEntry) {
  return new Date(entry.savedAt).toLocaleString('zh-CN', { hour12: false })
}

export function Backup({ data, restore }: { data: Data; restore: (data: Data, label: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [historyStatus, setHistoryStatus] = useState('正在读取本地备份…')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    listBackups()
      .then((entries) => {
        if (!active) return
        setHistory(entries)
        setHistoryStatus(entries.length ? '' : '下次保存时会自动备份当前版本')
      })
      .catch((e) => {
        if (active) setHistoryStatus(e.message || '无法读取本地备份')
      })
    return () => {
      active = false
    }
  }, [data])

  async function prepare(source: File | HistoryEntry) {
    setBusy(true)
    setError('')
    try {
      if (source instanceof File) {
        setPreview({ action: '导入', source: source.name, next: await importFile(source), current: data })
      } else {
        setPreview({
          action: '恢复',
          source: when(source),
          next: await readBackup(source.revision),
          current: data,
        })
      }
    } catch (e) {
      if (e instanceof SyntaxError) setError('无法解析文件，请选择有效的 JSON 备份')
      else setError(e instanceof Error ? e.message : '读取备份失败')
    } finally {
      setBusy(false)
    }
  }

  if (preview) {
    const { action, next, source, current } = preview
    const cleaning = action === '清理'
    const label = cleaning ? '清理示例' : action + '备份'
    const count = current.items.length - next.items.length
    return (
      <div className="backup">
        <strong>确认{label}？</strong>
        {cleaning ? (
          <p>将移除 {count} 条示例。你新增或编辑过的条目及其上级主题都会保留。</p>
        ) : (
          <p>
            将用「{source}」中的 {next.spaces?.length ?? 0} 个空间、{next.board.filter(Boolean).length}{' '}
            张卡片和 {next.items.length} 个条目替换当前数据，包含备注和看板布局。
          </p>
        )}
        {current !== data && (
          <div className="backup-error" role="alert">
            本地数据已更新，请取消后重新选择。
          </div>
        )}
        <div className="backup-confirm">
          <button type="button" className="btn" autoFocus onClick={() => setPreview(null)}>
            取消
          </button>
          <button
            type="button"
            className={cleaning ? 'btn danger' : 'btn primary'}
            disabled={current !== data}
            onClick={() => {
              setPreview(null)
              restore(next, label)
            }}
          >
            确认{action}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="backup">
      <p>数据自动保存在本机。导出 JSON 备份可将空间、主题、待办和看板布局迁移到另一台电脑。</p>
      <div className="backup-actions">
        <button type="button" className="btn" onClick={() => downloadData(data)}>
          <Download size={16} />
          导出备份
        </button>
        <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>
          <Upload size={16} />
          导入备份
        </button>
        <input
          hidden
          ref={input}
          type="file"
          accept=".json,application/json"
          aria-label="选择 JSON 备份"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void prepare(file)
          }}
        />
      </div>
      {error && (
        <div className="backup-error" role="alert">
          {error}
        </div>
      )}
      <div className="backup-title">
        <History size={16} />
        自动备份{busy && <small role="status">正在读取…</small>}
      </div>
      <div className="backup-history">
        {historyStatus && <p>{historyStatus}</p>}
        {history.map((entry) => (
          <div key={entry.revision} className="backup-version">
            <time dateTime={entry.savedAt}>{when(entry)}</time>
            <small>#{entry.revision}</small>
            <button
              type="button"
              disabled={busy}
              onClick={() => void prepare(entry)}
              aria-label={'恢复版本 ' + entry.revision}
            >
              <RotateCcw size={14} />
              恢复
            </button>
          </div>
        ))}
      </div>
      {data.items.some((item) => item.example) && (
        <button
          type="button"
          className="backup-clean"
          disabled={busy}
          onClick={() => {
            setError('')
            setPreview({ action: '清理', source: '', next: removeExamples(data), current: data })
          }}
        >
          <BrushCleaning size={15} />
          清理示例数据
        </button>
      )}
    </div>
  )
}
