import { Archive, CheckCircle2, Clock3, CornerDownRight, Inbox } from 'lucide-react'
import { inGroup, pathName, useApp, type GroupedView } from './actions.ts'
import { getIcon, priorities } from './catalog.ts'
import { Cover, coverColors } from './Cover.tsx'
import {
  boardSlots,
  compareSpaces,
  localDay,
  shelfTargets,
  spaceOf,
  walk,
  type Data,
  type Item,
  type Shelf,
} from './model.ts'
import { dateLabel, nextMonday } from './schedule.ts'
import { PriorityButton, PriorityFlag, TaskCheckbox, TaskMenuButton } from './Tasks.tsx'
import './shelf.css'

type Entry = { root: Item; children: { item: Item; depth: number }[]; path: string; topic?: Item }
export type ShelfGroup = { topic?: Item; count: number; entries: Entry[] }

export function shelfGroups(data: Data, kind: GroupedView, filter: number[]): ShelfGroup[] {
  const cards = new Set(data.board)
  const ancestry = new Map<string, { item: Item; topic?: Item; depth: number }>()
  const batches = new Map<string, Entry>()
  // 父项在前，子项继承最近的独立卡片。另一专属页的上级不可用作本页卡头。
  for (const item of [...walk(data.items, null), ...walk(data.items, 'inbox')]) {
    const parent = item.parent ? ancestry.get(item.parent) : undefined
    if (item.shelf && item.shelf.kind !== kind) {
      if (parent) ancestry.set(item.id, parent)
      continue
    }
    const topic = cards.has(item.id) ? item : parent?.topic
    const depth = item.shelf && item.shelf.root !== item.id ? (parent?.depth ?? 0) + 1 : 0
    ancestry.set(item.id, { item, topic, depth })
    if (!inGroup(item, kind)) continue
    // 完成记录可以逐项重新打开，父子任务分别保留自己的操作和筛选入口。
    const root = item.shelf?.root ?? item.id
    if (root === item.id) {
      // 卡头已包含空间和主题，行内只补最近上级。完整位置在详情中查看。
      const path = parent && parent.item !== topic ? parent.item.name : ''
      batches.set(root, { root: item, topic, path, children: [] })
    } else {
      batches.get(root)!.children.push({ item, depth })
    }
  }
  // 一个操作组只有一个恢复入口。筛选命中子项时也显示整组，明确恢复范围。
  const entries = [...batches.values()].filter(
    ({ root, children }) =>
      !filter.length ||
      filter.includes(root.priority) ||
      children.some(({ item }) => filter.includes(item.priority)),
  )
  // 延后和归档按操作时间排序。已完成沿用原看板顺序，卡内保留父项在前的层级顺序。
  if (kind !== 'done')
    entries.sort((a, b) => {
      const x = a.root.shelf!
      const y = b.root.shelf!
      if (kind === 'later' && x.date !== y.date) {
        if (!x.date) return 1
        if (!y.date) return -1
        return x.date < y.date ? -1 : 1
      }
      return y.at - x.at
    })

  const groups = new Map<string, ShelfGroup>()
  for (const entry of entries) {
    const { topic } = entry
    const id = topic?.id ?? 'inbox'
    const group = groups.get(id) ?? { topic, count: 0, entries: [] }
    group.entries.push(entry)
    group.count += 1 + entry.children.length
    groups.set(id, group)
  }
  if (kind === 'done') {
    const ordered: ShelfGroup[] = []
    for (const id of [...boardSlots(data), 'inbox']) {
      const group = id && groups.get(id)
      if (group) ordered.push(group)
    }
    return ordered
  }
  const bySpace = compareSpaces(data)
  return [...groups.values()].sort((a, b) => bySpace(a.topic?.id, b.topic?.id))
}

function schedule({ kind, at, date }: Shelf) {
  if (kind === 'archive') return dateLabel(new Date(at)) + '归档'
  if (!date) return '手动恢复'
  if (date === localDay(1)) return '明天恢复'
  if (date === nextMonday()) return '下周一恢复'
  return dateLabel(new Date(date + 'T12:00:00')) + '恢复'
}

function CompletedRow({ entry }: { entry: Entry }) {
  const { modal } = useApp()
  const { root, topic, path } = entry
  return (
    <div className="shelf-entry shelf-row completed-row" data-task={root.id}>
      <TaskCheckbox item={root} />
      <button
        className="shelf-task"
        aria-label={root.name}
        title={root.name + (root.note ? '\n' + root.note : '')}
        onClick={() => modal({ kind: 'edit', item: root })}
      >
        {path && (
          <small className="shelf-path" title={path}>
            {path}
          </small>
        )}
        {root === topic ? <span>主题已完成</span> : <span className="done">{root.name}</span>}
      </button>
      <PriorityButton item={root} />
      <TaskMenuButton item={root} />
    </div>
  )
}

function ShelfRow({ entry }: { entry: Entry }) {
  const { modal, restoreTask } = useApp()
  const { root, children, path } = entry
  const shelf = root.shelf!
  const later = shelf.kind === 'later'
  const Icon = later ? Clock3 : Archive
  const open = (item: Item) => modal({ kind: 'shelfDetail', item })
  return (
    <div className="shelf-entry">
      <div className="shelf-row">
        <button className="shelf-task" aria-label={root.name} onClick={() => open(root)}>
          {root === entry.topic ? (
            <span className="shelf-path" title={path}>
              原位置 · {path}
            </span>
          ) : (
            <>
              {path && (
                <small className="shelf-path" title={path}>
                  {path}
                </small>
              )}
              <span className={root.done ? 'done' : undefined}>{root.name}</span>
            </>
          )}
          <small className={shelf.date ? 'scheduled' : undefined}>
            <Icon size={13} />
            {schedule(shelf)}
            {!later && (root.done ? ' · 已完成' : ' · 未完成')}
          </small>
        </button>
        <button className="shelf-restore" aria-label={'恢复 ' + root.name} onClick={() => restoreTask(root)}>
          {children.length ? '恢复整组' : '恢复'}
        </button>
        {later && <TaskMenuButton item={root} />}
      </div>
      {children.map(({ item, depth }) => (
        <button
          key={item.id}
          className="shelf-child"
          style={{ paddingLeft: Math.min(depth, 4) * 14 }}
          aria-label={item.name}
          onClick={() => open(item)}
        >
          <CornerDownRight size={13} />
          <span className={item.done ? 'done' : undefined}>{item.name}</span>
          <small>{item.done ? '已完成' : '未完成'}</small>
        </button>
      ))}
    </div>
  )
}

function ShelfCard({ group }: { group: ShelfGroup }) {
  const { data } = useApp()
  const { topic, entries, count } = group
  const title = topic?.name ?? '收件箱'
  const Icon = topic ? getIcon(topic.icon) : Inbox
  const space = topic && spaceOf(data, topic.id)
  return (
    <article
      aria-label={title}
      className="topic-card shelf-card"
      style={coverColors(topic?.color ?? 'orange')}
    >
      <div className="card-head">
        {topic ? (
          <Cover icon={topic.icon} />
        ) : (
          <svg className="cover" viewBox="0 0 126 78" fill="currentColor" aria-hidden="true">
            <circle cx="66" cy="40" r="33" opacity=".13" />
            <path d="M34 46l10-23h43l11 23v21H34Z" opacity=".58" />
            <g transform="rotate(10 66 32)">
              <rect
                x="44"
                y="13"
                width="44"
                height="40"
                rx="5"
                fill="white"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M53 22h26m-26 7h16"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                opacity=".75"
              />
            </g>
            <path d="M31 43h23q2 9 12 9t12-9h22v19q0 7-7 7H38q-7 0-7-7Z" />
            <path d="M21 34l1 4 4 1-4 1-1 4-1-4-4-1 4-1M103 13l2 6 5 2-5 1-2 6-2-6-5-1 5-2" />
          </svg>
        )}
        <div className="card-meta">
          <h3 className="card-title" title={title}>
            <Icon size={18} />
            <span>{title}</span>
          </h3>
          <small title={space?.name}>
            <span>{space?.name ?? '未归类'}</span> · {count} 项
          </small>
        </div>
      </div>
      <div className="shelf-list">
        {entries.map((entry) =>
          entry.root.shelf ? (
            <ShelfRow key={entry.root.id} entry={entry} />
          ) : (
            <CompletedRow key={entry.root.id} entry={entry} />
          ),
        )}
      </div>
    </article>
  )
}

const emptyStates = {
  done: { Icon: CheckCircle2, label: '暂无已完成事项' },
  later: { Icon: Clock3, label: '暂无延后任务' },
  archive: { Icon: Archive, label: '暂无已归档任务' },
}

export function ShelfBoard({ kind, groups }: { kind: GroupedView; groups: ShelfGroup[] }) {
  const { filter, clearFilters } = useApp()
  const { Icon, label } = emptyStates[kind]
  if (!groups.length)
    return (
      <div className="empty">
        <Icon size={30} />
        <strong>{filter.length ? '没有匹配的任务' : label}</strong>
        {!!filter.length && (
          <button className="btn" onClick={clearFilters}>
            清除筛选
          </button>
        )}
      </div>
    )
  return (
    <div className="grid shelf-grid">
      {groups.map((group) => (
        <ShelfCard key={group.topic?.id ?? 'inbox'} group={group} />
      ))}
    </div>
  )
}

export function ShelfDetail({ item }: { item: Item }) {
  const { data, modal, restoreTask } = useApp()
  const targets = shelfTargets(data, item.id)
  const root = targets[0]
  const shelf = item.shelf!
  const later = shelf.kind === 'later'
  return (
    <div className="shelf-detail">
      <h3>{item.name}</h3>
      <dl>
        <dt>原位置</dt>
        <dd>{pathName(data, item)}</dd>
        <dt>优先级</dt>
        <dd>
          <PriorityFlag priority={item.priority} />
          {priorities[item.priority]}
        </dd>
        <dt>完成状态</dt>
        <dd>{item.done ? '已完成' : '未完成'}</dd>
        <dt>{later ? '恢复时间' : '归档时间'}</dt>
        <dd>{later ? shelf.date || '手动恢复' : new Date(shelf.at).toLocaleString('zh-CN')}</dd>
        <dt>备注</dt>
        <dd>{item.note || '无'}</dd>
      </dl>
      {targets.length > 1 && (
        <p>
          将一并恢复「{root.name}」和 {targets.length - 1} 个子项。
        </p>
      )}
      <div className="dialog-actions">
        <button className="btn" onClick={() => modal(null)}>
          返回
        </button>
        <button className="btn primary" onClick={() => restoreTask(root)}>
          {targets.length > 1 ? '恢复整组' : '恢复'}
        </button>
      </div>
    </div>
  )
}
