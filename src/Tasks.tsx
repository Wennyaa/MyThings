import { useState, useLayoutEffect, useRef, type CSSProperties } from 'react'
import {
  Plus,
  Check,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  GripVertical,
  StickyNote,
  Flag,
  Sun,
  Ellipsis,
  CornerDownRight,
  Maximize2,
  LayoutGrid,
  Inbox,
  CheckCircle2,
  RotateCcw,
  FolderOpen,
  X,
} from 'lucide-react'
import { useApp, pathName } from './actions.ts'
import {
  addItem,
  boardSlots,
  cardDropRange,
  normalChildren,
  type Item,
  ancestors,
  descendants,
  updateItem,
  spaceOf,
  compareSpaces,
} from './model.ts'
import { palette, makeItem, getIcon, priorities, priorityColors } from './catalog.ts'
import { Cover, coverColors } from './Cover.tsx'

export function PriorityFlag({ priority, size = 15 }: { priority: number; size?: number }) {
  return (
    <Flag
      size={size}
      strokeWidth={1.8}
      color={priorityColors[priority]}
      fill={
        priority < 2 ? priorityColors[priority] : priority === 4 ? 'none' : priorityColors[priority] + '3b'
      }
    />
  )
}

function visible(item: Item, filter: number[], hideDone: boolean) {
  return !item.shelf && (!hideDone || !item.done) && (!filter.length || filter.includes(item.priority))
}

function matchingParents(byId: Map<string, Item>, filter: number[], hideDone: boolean) {
  if (!hideDone && !filter.length) return null
  // 从匹配的待办向上标记，保留所有层级的父卡片。卡片自身命中不代表卡内有匹配的待办。
  const parents = new Set<string>()
  for (const item of byId.values()) {
    if (!visible(item, filter, hideDone)) continue
    let parent = item.parent
    while (parent && !parents.has(parent)) {
      parents.add(parent)
      parent = byId.get(parent)?.parent ?? null
    }
  }
  return parents
}

export function TaskCheckbox({ item }: { item: Item }) {
  const { toggle } = useApp()
  return (
    <button
      className="box"
      role="checkbox"
      aria-checked={item.done}
      aria-label={item.name}
      title={item.done ? '重新打开' : '标记完成'}
      onClick={() => toggle(item)}
    >
      {item.done && <Check size={13} strokeWidth={3.2} />}
    </button>
  )
}

export function TaskMenuButton({ item }: { item: Item }) {
  const { popup } = useApp()
  return (
    <button
      className="tiny"
      aria-label={'更多操作 ' + item.name}
      title="更多操作"
      onClick={(e) => popup(e, item.shelf?.kind === 'later' ? 'later' : 'task', item.id)}
    >
      <Ellipsis size={17} />
    </button>
  )
}

export function PriorityButton({ item }: { item: Item }) {
  const { popup } = useApp()
  return (
    <button
      className="tiny flag"
      aria-label={item.name + '的优先级 ' + priorities[item.priority]}
      title={'优先级 · ' + priorities[item.priority]}
      onClick={(e) => popup(e, 'priority', item.id)}
    >
      <PriorityFlag priority={item.priority} />
    </button>
  )
}

function Row({ item, depth, flat }: { item: Item; depth: number; flat: boolean }) {
  const { data, go, update, modal, drag, filter, hideDone } = useApp()
  const kids = normalChildren(data, item.id)
  const hasKids = kids.length > 0
  const complete = kids.filter((k) => k.done).length
  const path = flat ? pathName(data, item) : ''
  const matching = !filter.length || filter.includes(item.priority)
  if (
    !flat &&
    !visible(item, filter, hideDone) &&
    (!hasKids || !descendants(data, item.id).some((x) => visible(x, filter, hideDone)))
  )
    return null
  const folded = !filter.length && item.folded
  const allowDrag = !flat
  const indent = Math.min(depth, 5)
  // 已完成项和筛选时仅用于展示层级的父项保留旗帜，不再突出整行。
  const highlight = !item.done && matching && item.priority < 2 ? item.priority : undefined
  return (
    <>
      <div
        className={'task' + (item.done ? ' checked' : '') + (flat ? ' flat' : '') + (!matching ? ' dim' : '')}
        data-task={item.id}
        data-highlight={highlight}
        style={{ '--depth': indent } as CSSProperties}
        onPointerDown={(e) => {
          if (allowDrag) drag(e, 'task', item.id)
        }}
      >
        {allowDrag && (
          <span className="grab" title="拖动排序，拖到另一条待办中间可设为子项">
            <GripVertical size={14} />
          </span>
        )}
        <TaskCheckbox item={item} />
        <button
          className="task-title"
          data-drag={allowDrag ? 'task' : undefined}
          title={item.name + (item.note ? '\n' + item.note : '')}
          onClick={() => modal({ kind: 'edit', item })}
        >
          <span>{item.name}</span>
          {flat && <small>{path || '顶层主题'}</small>}
        </button>
        <span className="row-tools">
          <TaskMenuButton item={item} />
          <button
            className="tiny"
            aria-label={'添加子项 ' + item.name}
            title="添加子项"
            onClick={() => modal({ kind: 'edit', item: makeItem(item.id), create: true })}
          >
            <Plus size={16} />
          </button>
        </span>
        {hasKids && (
          <button
            className="subcount"
            aria-expanded={!folded}
            title={flat ? '查看子项' : folded ? '展开子项' : '收起子项'}
            onClick={() =>
              flat || filter.length ? go({ topic: item.id }) : update(item, { folded: !item.folded })
            }
          >
            {complete}/{kids.length}
            {folded || flat ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          </button>
        )}
        {item.note && (
          <button
            className="tiny note"
            title={item.note}
            aria-label="查看备注"
            onClick={() => modal({ kind: 'edit', item })}
          >
            <StickyNote size={14} />
          </button>
        )}
        <button
          className={'tiny today-btn' + (item.today ? ' lit' : '')}
          aria-label={(item.today ? '移出今天 ' : '加入今天 ') + item.name}
          aria-pressed={item.today}
          title={item.today ? '移出今天' : '加入今天'}
          onClick={() => update(item, { today: !item.today }, item.today ? '移出今天' : '加入今天')}
        >
          <Sun size={16} strokeWidth={2.1} fill={item.today ? '#ffd27a' : 'none'} />
        </button>
        <PriorityButton item={item} />
      </div>
      {hasKids &&
        !folded &&
        !flat &&
        kids.map((k) => <Row key={k.id} item={k} depth={depth + 1} flat={false} />)}
    </>
  )
}

function QuickAdd({ parent, today = false }: { parent: string; today?: boolean }) {
  const [name, setName] = useState('')
  const [open, setOpen] = useState(false)
  const { data, change, modal } = useApp()
  const input = useRef<HTMLInputElement>(null)
  function add() {
    if (!name.trim()) return
    const newItem = { ...makeItem(parent, name.trim()), today }
    change(addItem(data, newItem), '添加待办')
    setName('')
    input.current?.focus()
  }
  function close() {
    setOpen(false)
    setName('')
  }
  return open ? (
    <form
      className="quick-editor"
      onSubmit={(e) => {
        e.preventDefault()
        add()
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && !name.trim()) close()
      }}
    >
      <input
        ref={input}
        autoFocus
        placeholder="输入待办，回车添加"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') close()
        }}
      />
      <button
        type="button"
        className="tiny"
        title="更多设置"
        onClick={() => {
          modal({ kind: 'edit', item: { ...makeItem(parent, name.trim()), today }, create: true })
          close()
        }}
      >
        <Ellipsis size={16} />
      </button>
      <button className="tiny" type="submit" disabled={!name.trim()} title="添加">
        <Check size={17} />
      </button>
      <button className="tiny" type="button" onClick={close} title="取消">
        <X size={16} />
      </button>
    </form>
  ) : (
    <button className="add-item" onClick={() => setOpen(true)}>
      <Plus size={17} strokeWidth={2.1} />
      添加待办
    </button>
  )
}

export function CardProgress({
  done,
  total,
  completed,
}: {
  done: boolean
  total: number
  completed: number
}) {
  const count = total ? (100 * completed) / total : done ? 100 : 0
  return (
    <>
      <span
        className="progress"
        aria-label="子项完成进度"
        role="progressbar"
        aria-valuenow={Math.round(count)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <i style={{ width: count + '%' }} />
      </span>
      <span>{total ? completed + ' / ' + total : done ? '已完成' : '未开始'}</span>
    </>
  )
}

function Card({ item, focus = false }: { item: Item; focus?: boolean }) {
  const { go, data, change, popup, drag, modal, toggle, space, hideDone } = useApp()
  const owner = spaceOf(data, item.id)
  const OwnerIcon = owner ? getIcon(owner.icon) : FolderOpen
  const kids = normalChildren(data, item.id)
  const done = kids.filter((t) => t.done).length
  const collapsed = !focus && data.collapsed.includes(item.id)
  const path = item.parent ? pathName(data, item) : ''
  const Icon = getIcon(item.icon)
  const ready = !!kids.length && done === kids.length && !item.done
  const hiddenHigh =
    collapsed && descendants(data, item.id).some((x) => !x.shelf && x.priority === 0 && !x.done)
  return (
    <article
      className={'topic-card' + (collapsed ? ' collapsed' : '') + (focus ? ' focused' : '')}
      style={coverColors(item.color)}
      data-destination={item.id}
    >
      <div
        className="card-head"
        onPointerDown={(e) => {
          if (!focus) drag(e, 'card', item.id)
        }}
      >
        <Cover icon={item.icon} />
        <div className="card-meta">
          {path && !focus && (
            <div className="parent-path" title={path}>
              <CornerDownRight size={11} />
              {path}
            </div>
          )}
          <button
            className={'card-title' + (item.done ? ' done' : '')}
            data-drag="card"
            title={focus ? '编辑主题' : item.name + ' · 打开主题'}
            onClick={() => (focus ? modal({ kind: 'edit', item }) : go({ topic: item.id }))}
          >
            <Icon size={19} strokeWidth={2.25} />
            <span>{item.name}</span>
          </button>
          <button
            className="progress-line"
            data-drag="card"
            aria-label={(item.done ? '重新打开' : '完成主题') + item.name}
            title={item.done ? '重新打开主题' : '标记整个主题完成'}
            onClick={() => toggle(item)}
          >
            <CardProgress done={item.done} total={kids.length} completed={done} />
            {hiddenHigh && <PriorityFlag priority={0} size={13} />}
          </button>
        </div>
        <button
          className="tiny card-more"
          aria-label={item.name + '主题菜单'}
          title="主题设置"
          onClick={(e) => popup(e, 'card', item.id)}
        >
          <Ellipsis size={19} />
        </button>
        {!focus && (
          <span className="head-grip" title="拖动调整卡片位置">
            <GripVertical size={16} />
          </span>
        )}
      </div>
      {!collapsed && (
        <>
          {(item.note || focus || ready || item.done) && (
            <div className="card-note">
              {item.note && <button onClick={() => modal({ kind: 'edit', item })}>{item.note}</button>}
              {(focus || ready || item.done) && (
                <button className="complete-topic" onClick={() => toggle(item)}>
                  <CheckCircle2 size={15} />
                  {item.done ? '已完成 · 重新打开' : ready ? '确认完成主题' : '标记整个主题完成'}
                </button>
              )}
            </div>
          )}
          <div className="task-list">
            {kids.map((child) => (
              <Row key={child.id} item={child} depth={0} flat={false} />
            ))}
            {!kids.length && <div className="no-tasks">还没有待办</div>}
            {!!kids.length && hideDone && kids.every((k) => k.done) && (
              <div className="no-tasks">已隐藏 {kids.length} 项已完成待办</div>
            )}
          </div>
        </>
      )}
      <div className="card-foot">
        {!collapsed && <QuickAdd parent={item.id} />}
        {!collapsed && !focus && !space && !!data.spaces?.length && item.parent === null && (
          <button
            className="space-tag"
            title={(owner?.name ?? '未归类') + ' · 移动到空间'}
            aria-label={item.name + '所属空间'}
            onClick={() => modal({ kind: 'assign', item })}
          >
            <OwnerIcon size={14} color={owner ? palette(owner.color)[0] : undefined} />
            <span>{owner?.name ?? '未归类'}</span>
          </button>
        )}
        {collapsed && (
          <button className="add-item" onClick={() => go({ topic: item.id })}>
            <Maximize2 size={14} />
            打开主题
          </button>
        )}
        {!collapsed && item.manualOrder && (
          <button
            className="restore-order"
            title="恢复优先级排序"
            aria-label="恢复优先级排序"
            onClick={() => change(updateItem(data, item.id, { manualOrder: false }), '恢复优先级排序')}
          >
            <RotateCcw size={13} />
            手动排序
          </button>
        )}
        {!focus && (
          <button
            className="tiny"
            aria-label={(collapsed ? '展开' : '收起') + item.name}
            title={collapsed ? '展开卡片' : '收起卡片'}
            onClick={() =>
              change({
                ...data,
                collapsed: collapsed
                  ? data.collapsed.filter((id) => id !== item.id)
                  : [...data.collapsed, item.id],
              })
            }
          >
            {collapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
          </button>
        )}
      </div>
    </article>
  )
}

export function Board() {
  const { data, draggedCardId, create, modal, space, filter, hideDone, clearFilters } = useApp()
  const layout = space ?? data
  const [maxCols, setMax] = useState(3)
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const ro = new ResizeObserver((entries) =>
      setMax(Math.max(1, Math.floor((entries[0].contentRect.width + 18) / 282))),
    )
    ro.observe(ref.current!)
    return () => ro.disconnect()
  }, [])
  const cols = Math.min(layout.columns, maxCols)
  const byId = new Map(data.items.map((t) => [t.id, t]))
  const matches = matchingParents(byId, filter, hideDone)
  // 筛选只隐藏卡片，不重排当前视图的槽位编号。
  const slots = space ? [...space.board] : boardSlots(data)
  const dragging = !!draggedCardId
  const range = dragging && !space && data.spaces?.length ? cardDropRange(data, slots, draggedCardId) : null
  if (dragging) {
    const size = Math.min((Math.ceil(slots.length / cols) + 1) * cols, range?.end ?? Infinity)
    while (slots.length < size) slots.push(null)
  }
  return (
    <div
      ref={ref}
      className={'grid' + (dragging ? ' arranging' : '')}
      style={{ '--cols': cols } as CSSProperties}
    >
      {!layout.board.some(Boolean) ? (
        <Empty
          label={space ? '这个空间还没有主题' : '从一个主题开始'}
          action={space && data.board.length ? '选择已有主题' : '新建主题'}
          click={() => (space && data.board.length ? modal({ kind: 'space', space }) : create(null))}
        />
      ) : matches && !dragging && !slots.some((id) => id && !byId.get(id)?.shelf && matches.has(id)) ? (
        <Empty
          label={
            !filter.length && slots.every((id) => !id || byId.get(id)?.shelf || byId.get(id)?.done)
              ? '所有主题均已完成'
              : '没有匹配的待办'
          }
          action="清除筛选"
          click={clearFilters}
        />
      ) : (
        slots.map((id, i) => {
          const item = id && byId.get(id)
          const locked = range && (i < range.start || i >= range.end)
          // 被移出日常看板的独立子卡仍占用原始槽位，拖动时也不能覆盖它。
          if (item && item.shelf) return null
          if (item && matches && !matches.has(item.id))
            return dragging ? (
              <div key={i} className="grid-space locked">
                已隐藏的卡片
              </div>
            ) : null
          if (!item && locked) return <div key={'empty' + i} className="grid-space locked" />
          if (!item)
            return (
              <div key={'empty' + i} className="grid-space" data-slot={i}>
                <button
                  onClick={() => {
                    const next = makeItem(null)
                    modal({ kind: 'edit', create: true, item: next, slot: i })
                  }}
                >
                  <Plus size={18} />
                  {dragging ? '拖到这里' : '新建主题'}
                </button>
              </div>
            )
          return (
            <div key={item.id} className="slot" data-slot={locked ? undefined : i} data-card-id={item.id}>
              <Card item={item} />
            </div>
          )
        })
      )}
    </div>
  )
}

function Empty({ label, action, click }: { label: string; action: string; click: () => void }) {
  return (
    <div className="empty">
      <LayoutGrid size={34} />
      <strong>{label}</strong>
      <button className="btn" onClick={click}>
        {action}
      </button>
    </div>
  )
}

export function Detail({ item }: { item: Item }) {
  const { go, data, space } = useApp()
  return (
    <div className="detail">
      <div className="crumbs">
        <button onClick={() => go('board')}>全部</button>
        {space && (
          <span>
            <ChevronRight size={13} />
            <button onClick={() => go({ space: space.id })}>{space.name}</button>
          </span>
        )}
        {ancestors(data, item.id)
          .filter((p) => !p.shelf)
          .map((p) => (
            <span key={p.id}>
              <ChevronRight size={13} />
              <button onClick={() => go({ topic: p.id })}>{p.name}</button>
            </span>
          ))}
        <ChevronRight size={13} />
        {item.name}
      </div>
      <Card item={item} focus />
    </div>
  )
}

export function Collection({ view }: { view: 'today' | 'inbox' }) {
  const { data, filter, hideDone, go } = useApp()
  const flat = view !== 'inbox'
  const list =
    view === 'inbox' ? normalChildren(data, 'inbox') : data.items.filter((t) => !t.shelf && t.today)
  if (view === 'today') {
    const bySpace = compareSpaces(data)
    list.sort((a, b) => Number(a.done) - Number(b.done) || bySpace(a.id, b.id) || a.priority - b.priority)
  }
  const visibleItems = list.filter(
    (x) =>
      visible(x, filter, hideDone) ||
      (!flat && descendants(data, x.id).some((child) => visible(child, filter, hideDone))),
  )
  const Icon = view === 'inbox' ? Inbox : Sun
  return (
    <section className="collection" data-destination={view === 'inbox' ? 'inbox' : undefined}>
      {visibleItems.map((item) => (
        <Row key={item.id} item={item} depth={0} flat={flat} />
      ))}
      {!visibleItems.length && (
        <div className="blank">
          <Icon size={32} />
          {filter.length ? '没有匹配的待办' : view === 'inbox' ? '收件箱已清空' : '今天还没有安排'}
          {view === 'today' && (
            <button className="btn" onClick={() => go('board')}>
              从看板挑选
            </button>
          )}
        </div>
      )}
      <div className="card-foot">
        <QuickAdd parent="inbox" today={view === 'today'} />
      </div>
    </section>
  )
}
