import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import {
  ChevronRight,
  Sun,
  Plus,
  X,
  Check,
  ArrowDown,
  ArrowUp,
  ArrowDownWideNarrow,
  FolderInput,
  LayoutGrid,
  MoveRight,
  CircleCheck,
  Trash2,
  SquarePen,
  ChevronsUp,
  ChevronsDown,
  Search,
  GalleryVerticalEnd,
  Rows3,
  ArrowUpRight,
  Inbox,
  Archive,
  Clock3,
  CalendarClock,
} from 'lucide-react'
import { type Menu, type Modal, useApp, pathName, isGroupedView, inGroup, titles } from './actions.ts'
import {
  addItem,
  assignSpace,
  boardSlots,
  cardDropRange,
  compareSpaces,
  spaceOf,
  ancestors,
  normalChildren,
  normalParent,
  descendants,
  moveCard,
  moveItem,
  setCard,
  updateItem,
  type Item,
  type Data,
} from './model.ts'
import { priorities } from './catalog.ts'
import { ThemePicker, ThemePreview } from './ThemePicker.tsx'
import { AppearanceLibrary } from './Appearance.tsx'
import { PriorityFlag } from './Tasks.tsx'
import { Backup } from './Backup.tsx'
import { Postpone } from './Postpone.tsx'
import { ShelfDetail } from './Shelf.tsx'
import { AssignDialog, SpaceForm, SpaceMenu } from './Spaces.tsx'

export function Popover({ menu, close }: { menu: Menu; close: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const {
    data,
    visibleCards,
    filter,
    hideDone,
    setFilters,
    clearFilters,
    modal,
    go,
    toggle,
    remove,
    change,
    update,
    create,
    view,
    space,
    shelve,
    restoreTask,
  } = useApp()
  const layout = space ?? data
  function layoutChange(fields: Partial<Pick<Data, 'board' | 'columns'>>, label: string) {
    if (!space) return change({ ...data, ...fields }, label)
    change({ ...data, spaces: data.spaces?.map((s) => (s.id === space.id ? { ...s, ...fields } : s)) }, label)
  }
  function collapseAll(collapse: boolean) {
    // 只切换当前看板中的卡片，保留其他空间的折叠状态。
    const visible = new Set(layout.board.filter((id): id is string => id !== null && visibleCards.has(id)))
    const remaining = data.collapsed.filter((id) => !visible.has(id))
    change({ ...data, collapsed: collapse ? [...remaining, ...visible] : remaining })
  }
  const item = data.items.find(
    (t) => t.id === menu.id && (menu.kind === 'later' ? t.shelf?.kind === 'later' : !t.shelf),
  )
  useLayoutEffect(() => {
    if (menu.id && menu.kind !== 'space' && !item) {
      close()
      return
    }
    const box = ref.current!
    const { anchor } = menu
    const h = box.offsetHeight
    box.style.left =
      Math.max(8, Math.min(innerWidth - box.offsetWidth - 10, anchor.right - box.offsetWidth)) + 'px'
    box.style.top =
      Math.max(
        8,
        anchor.bottom + h + 15 > innerHeight
          ? Math.min(innerHeight - h - 10, anchor.top - h - 5)
          : anchor.bottom + 6,
      ) + 'px'
    function outside(e: Event) {
      if (!box.contains(e.target as Node)) close()
    }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', outside, true)
    return () => {
      window.removeEventListener('pointerdown', outside)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', outside, true)
    }
  }, [menu, close, item])
  function action(icon: ReactNode, label: string, click: () => void, danger = false) {
    return (
      <button
        className={danger ? 'red' : ''}
        onClick={() => {
          close()
          click()
        }}
      >
        {icon}
        {label}
      </button>
    )
  }
  function itemMenu(t: Item) {
    const parent = normalParent(data, t),
      onBoard = data.board.includes(t.id)
    const inInbox = (ancestors(data, t.id)[0] ?? t).parent === 'inbox'
    const siblings = normalChildren(data, parent),
      index = siblings.indexOf(t)
    const sortable = menu.kind === 'task' && view !== 'today' && view !== 'done'
    const canMoveTo = (peer: Item | undefined) =>
      sortable && peer && (parent === 'inbox' || peer.done === t.done)
    const orderLabel = t.manualOrder ? '恢复优先级排序' : '子项改为手动排序'
    const edit = () => modal({ kind: 'edit', item: t })
    function reorder(delta: number) {
      const target = siblings[delta === 1 ? index + 2 : index - 1]?.id ?? null
      change(moveItem(data, t.id, parent, target), '调整顺序')
    }
    return (
      <>
        {action(<SquarePen />, menu.kind === 'card' ? '编辑主题' : '编辑待办', edit)}
        {menu.kind === 'card' &&
          !inInbox &&
          action(<FolderInput />, '移动到空间', () => modal({ kind: 'assign', item: t }))}
        {action(<Plus />, '添加子项', () => create(t.id))}
        {action(<Sun />, t.today ? '移出今天' : '加入今天', () =>
          update(t, { today: !t.today }, t.today ? '移出今天' : '加入今天'),
        )}
        {parent !== null && !t.done && action(<Clock3 />, '延后', () => modal({ kind: 'postpone', item: t }))}
        {action(<CircleCheck />, t.done ? '重新打开' : '标记完成', () => toggle(t))}
        <hr />
        {action(<ArrowUpRight />, '打开主题', () => go({ topic: t.id }))}
        {(menu.kind === 'card' || normalChildren(data, t.id).length > 0) &&
          action(<ArrowDownWideNarrow />, orderLabel, () =>
            change(updateItem(data, t.id, { manualOrder: !t.manualOrder }), orderLabel),
          )}
        {parent !== null &&
          !inInbox &&
          action(<LayoutGrid />, onBoard ? '取消独立卡片' : '独立显示为卡片', () =>
            change(setCard(data, t.id, !onBoard), onBoard ? '取消独立卡片' : '独立显示为卡片'),
          )}
        {canMoveTo(siblings[index - 1]) && action(<ArrowUp />, '上移一项', () => reorder(-1))}
        {canMoveTo(siblings[index + 1]) && action(<ArrowDown />, '下移一项', () => reorder(1))}
        {parent !== 'inbox' &&
          action(<Inbox />, '移到收件箱', () =>
            change(updateItem(moveItem(data, t.id, 'inbox'), t.id, { example: false }), '移到收件箱'),
          )}
        <hr />
        {parent !== null && action(<Archive />, '归档', () => shelve(t, 'archive'))}
        {action(<Trash2 />, parent === null ? '删除主题' : '删除待办', () => remove(t), true)}
      </>
    )
  }
  return (
    <div ref={ref} className="popup">
      {menu.kind === 'later' ? (
        item && (
          <>
            {action(<CalendarClock />, '修改延后时间', () => modal({ kind: 'postpone', item }))}
            {action(<Sun />, '恢复并加入今天', () => restoreTask(item, true))}
            <hr />
            {action(<Archive />, '归档', () => shelve(item, 'archive'))}
          </>
        )
      ) : menu.kind === 'space' && menu.id ? (
        <SpaceMenu id={menu.id} />
      ) : menu.kind === 'layout' ? (
        <>
          <b>每行卡片数</b>
          <div className="choices">
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                aria-pressed={layout.columns === n}
                onClick={() => layoutChange({ columns: n }, '调整列数')}
              >
                {n} 列
              </button>
            ))}
          </div>
          <div className="caption">窄屏会自动减少列数</div>
          <hr />
          {action(<ChevronsDown />, '展开所有卡片', () => collapseAll(false))}
          {action(<ChevronsUp />, '收起所有卡片', () => collapseAll(true))}
          {action(<Rows3 />, '整理网格空位', () =>
            layoutChange({ board: layout.board.filter(Boolean) }, '整理网格空位'),
          )}
        </>
      ) : menu.kind === 'priority' || menu.kind === 'filter' ? (
        <>
          {menu.kind === 'filter' && !isGroupedView(view) && (
            <>
              <button aria-pressed={hideDone} onClick={() => setFilters(filter, !hideDone)}>
                <span className="opt-check" data-checked={hideDone}>
                  {hideDone && <Check size={12} />}
                </span>
                隐藏已完成
              </button>
              <hr />
            </>
          )}
          <b>优先级</b>
          {priorities.map((name, i) => {
            const selected = menu.kind === 'filter' ? filter.includes(i) : item?.priority === i
            return (
              <button
                key={i}
                aria-pressed={selected}
                onClick={() => {
                  if (menu.kind === 'filter') {
                    setFilters(selected ? filter.filter((n) => n !== i) : [...filter, i], hideDone)
                  } else if (item) {
                    update(item, { priority: i }, '修改优先级')
                    close()
                  }
                }}
              >
                <PriorityFlag priority={i} />
                {name}
                {selected && <Check className="to-end" />}
              </button>
            )
          })}
          {menu.kind === 'filter' && (
            <>
              <hr />
              <button onClick={clearFilters}>清除筛选</button>
            </>
          )}
        </>
      ) : (
        item && itemMenu(item)
      )}
    </div>
  )
}

function Editor({ config }: { config: Extract<Modal, { kind: 'edit' }> }) {
  const { item, create, slot } = config
  const { data, modal, remove, change, space } = useApp()
  const [draft, set] = useState(item)
  const [owner, setOwner] = useState(() => (create ? space : spaceOf(data, item.id))?.id ?? '')
  const [error, setError] = useState('')
  const parent = draft.parent
  const visibleParent = normalParent(data, draft)
  const isRoot = parent === null
  const isCard = data.board.includes(item.id) || isRoot
  const possible = useMemo(() => {
    const forbidden = new Set([item.id, ...descendants(data, item.id).map((t) => t.id)])
    const items = new Map(data.items.map((t) => [t.id, t]))
    return data.items
      .filter((t) => !t.shelf && !forbidden.has(t.id))
      .map((p) => (
        <option value={p.id} key={p.id}>
          {[pathName(data, p, items), p.name].filter(Boolean).join(' / ')}
        </option>
      ))
  }, [data, item.id])
  function patch(p: Partial<Item>) {
    set({ ...draft, ...p })
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!draft.name.trim()) return
    const nextItem = { ...draft, name: draft.name.trim(), note: draft.note.trim(), example: false }
    let next = data
    if (create) {
      next = addItem(next, nextItem)
    } else {
      const latest = data.items.find((t) => t.id === item.id)
      if (!latest || latest !== item) {
        setError('此条目已在其他页面更改，请关闭后重新编辑。')
        return
      }
      if (item.parent !== parent) next = moveItem(next, item.id, parent)
      next = updateItem(next, item.id, nextItem)
    }
    if (next === data || next.items.find((t) => t.id === item.id)?.parent !== parent) {
      setError('无法放到这个位置，请重新选择上级。')
      return
    }
    if (isRoot) {
      if (owner && !data.spaces?.some((s) => s.id === owner)) {
        setError('该空间已删除，请重新选择。')
        return
      }
      next = assignSpace(next, item.id, owner || null)
      if (slot !== undefined && !space) {
        // 先以新增前的网格定位空格，避免新卡参与排序后把后续空间挤出原位。
        const board = boardSlots(data)
        const { start, end } = cardDropRange(next, board, item.id)
        if (board[slot] === null && slot >= start && slot < end) {
          board[slot] = item.id
          next = { ...next, board }
        }
      } else if (slot !== undefined && space?.id === owner) {
        next = moveCard(next, item.id, slot, space.id)
      }
    }
    if (visibleParent && visibleParent !== 'inbox') {
      next = updateItem(next, visibleParent, { folded: false })
      next = { ...next, collapsed: next.collapsed.filter((id) => id !== visibleParent) }
    }
    change(next, (create ? '新建' : '编辑') + (isRoot ? '主题' : '待办'))
    modal(null)
  }
  return (
    <form onSubmit={submit} className="editor">
      {isCard && <ThemePreview item={draft} />}
      <input
        className="field title-field"
        aria-label="名称"
        placeholder={isRoot ? '输入主题名称' : '要做什么？'}
        autoFocus
        required
        value={draft.name}
        onChange={(e) => patch({ name: e.target.value })}
      />
      {isCard && <ThemePicker icon={draft.icon} color={draft.color} onChange={patch} />}
      <div className="edit-line">
        <label htmlFor="location">所属主题</label>
        <select
          id="location"
          className="field"
          value={visibleParent ?? ''}
          onChange={(e) => patch({ parent: e.target.value || null })}
        >
          <option value="">顶层主题（独立卡片）</option>
          <option value="inbox">收件箱</option>
          {possible}
        </select>
      </div>
      {isRoot && !!data.spaces?.length && (
        <div className="edit-line">
          <label htmlFor="owner">所属空间</label>
          <select id="owner" className="field" value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">未归类</option>
            {data.spaces.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="edit-line">
        <label>优先级</label>
        <div className="priority-set">
          {priorities.map((name, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={i === draft.priority}
              onClick={() => patch({ priority: i })}
            >
              <PriorityFlag priority={i} size={13} />
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="edit-line">
        <label htmlFor="today">加入今天</label>
        <button
          id="today"
          type="button"
          className="switch"
          role="switch"
          aria-checked={draft.today}
          onClick={() => patch({ today: !draft.today })}
        >
          <i />
        </button>
      </div>
      <textarea
        className="field"
        rows={3}
        aria-label="备注"
        placeholder="添加备注…"
        value={draft.note}
        onChange={(e) => patch({ note: e.target.value })}
      />
      {error && <div className="red">{error}</div>}
      <div className="dialog-actions">
        {!create && (
          <button type="button" className="tiny delete" onClick={() => remove(item)} title="删除">
            <Trash2 size={17} />
          </button>
        )}
        <button type="button" className="btn" onClick={() => modal(null)}>
          取消
        </button>
        <button className="btn primary" disabled={!draft.name.trim()}>
          {create ? '创建' : '保存'}
        </button>
      </div>
    </form>
  )
}

function Finder() {
  const { data, modal, go, view } = useApp()
  const special = isGroupedView(view)
  const [q, set] = useState('')
  const match = q.trim().toLowerCase()
  const byId = new Map(data.items.map((t) => [t.id, t]))
  const results = data.items.filter((t) => {
    if (special ? !inGroup(t, view) : !!t.shelf) return false
    if (!match) return special || data.board.includes(t.id)
    const path = special ? pathName(data, t, byId) : ''
    return (t.name + ' ' + t.note + ' ' + path).toLowerCase().includes(match)
  })
  const bySpace = compareSpaces(data)
  results.sort((a, b) => bySpace(a.id, b.id))
  return (
    <>
      <input
        type="search"
        className="field"
        value={q}
        autoFocus
        placeholder={special ? '搜索' + titles[view] + '任务' : '搜索主题、待办和备注'}
        onChange={(e) => set(e.target.value)}
      />
      <div className="found">
        {!results.length && <p>没有找到匹配项</p>}
        {results.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              if (item.shelf) modal({ kind: 'shelfDetail', item })
              else if (!special && (normalChildren(data, item.id).length || item.parent === null))
                go({ topic: item.id })
              else modal({ kind: 'edit', item })
            }}
          >
            <Search size={15} />
            <span>
              {item.name}
              <small>{pathName(data, item, byId) || '顶层主题'}</small>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
    </>
  )
}

function dialogTitle(config: Modal) {
  switch (config.kind) {
    case 'space':
      return config.space ? '编辑空间' : '新建空间'
    case 'assign':
      return '移动到空间'
    case 'edit':
      return (
        (config.create ? '新建' : '编辑') +
        (config.item.parent === null
          ? '主题'
          : config.create && config.item.parent !== 'inbox'
            ? '子项'
            : '待办')
      )
    case 'confirm':
    case 'notice':
      return config.title
    case 'search':
      return '搜索'
    case 'help':
      return '使用指南'
    case 'backup':
      return '数据与备份'
    case 'appearance':
      return '外观主题库'
    case 'postpone':
      return config.item.shelf ? '修改延后时间' : '延后任务'
    case 'shelfDetail':
      return config.item.shelf?.kind === 'archive' ? '已归档任务' : '延后任务'
  }
}

export function Dialog({ config, contentRef }: { config: Modal; contentRef: RefObject<HTMLElement | null> }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { data, change, go, modal } = useApp()
  useEffect(() => {
    const d = ref.current!
    const content = contentRef.current
    // 打开弹窗后背景滚动条会隐藏，提前判断它是否占用布局宽度。
    d.toggleAttribute('data-keep-gutter', content !== null && content.offsetWidth > content.clientWidth)
    d.showModal()
    d.querySelector<HTMLElement>('input[type="search"],.title-field')?.focus()
    return () => d.close()
  }, [config, contentRef])
  const title = dialogTitle(config)
  const expired =
    (config.kind === 'postpone' || config.kind === 'shelfDetail') && !data.items.includes(config.item)
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={() => modal(null)}
      onClick={(e) => {
        if (e.target === ref.current) modal(null)
      }}
    >
      <div className="dialog-body">
        <div className="dialog-heading">
          <h2>{title}</h2>
          <button className="tiny" aria-label="关闭" onClick={() => modal(null)}>
            <X size={19} />
          </button>
        </div>
        {expired ? (
          <p role="alert">任务状态已更新，请关闭后重新查看。</p>
        ) : config.kind === 'postpone' ? (
          <Postpone item={config.item} />
        ) : config.kind === 'shelfDetail' ? (
          <ShelfDetail item={config.item} />
        ) : config.kind === 'notice' ? (
          <>
            <p>{config.body}</p>
            <div className="dialog-actions">
              <button className="btn primary" onClick={() => modal(null)}>
                知道了
              </button>
            </div>
          </>
        ) : config.kind === 'space' ? (
          <SpaceForm config={config} />
        ) : config.kind === 'assign' ? (
          <AssignDialog item={config.item} />
        ) : config.kind === 'edit' ? (
          <Editor config={config} />
        ) : config.kind === 'search' ? (
          <Finder />
        ) : config.kind === 'appearance' ? (
          <AppearanceLibrary />
        ) : config.kind === 'backup' ? (
          <Backup
            data={data}
            restore={(next, label) => {
              change(next, label)
              go('board')
            }}
          />
        ) : config.kind === 'confirm' ? (
          <>
            <p>{config.body}</p>
            <div className="dialog-actions">
              <button className="btn" onClick={() => modal(null)}>
                取消
              </button>
              <button
                className={'btn ' + (config.danger ? 'danger' : 'primary')}
                onClick={() => {
                  modal(null)
                  config.action()
                }}
              >
                {config.confirm}
              </button>
            </div>
          </>
        ) : (
          <div className="help">
            <h3>
              <FolderInput />
              空间归类
            </h3>
            <p>
              在「我的空间」拖动空间名称调整顺序，触屏请拖左侧点阵。「全部」、搜索结果和其他跨空间视图跟随这个顺序，未归类排在最后。「今天」先列未完成项，再按空间和优先级排列。
            </p>
            <p>
              从左侧「我的空间」新建空间并勾选已有主题。拖动顶层主题卡片到左侧空间，或选择卡片菜单中的「移动到空间」，整组子项会跟随移动。
            </p>
            <p>
              「全部」和各空间分别记住优先级和「隐藏已完成」。切回或刷新时自动恢复，清除筛选只影响当前看板。
            </p>
            <h3>
              <LayoutGrid />
              移动卡片
            </h3>
            <p>按住彩色卡头，在同一空间内换位或拖到高亮的空格。通过「布局」调整列数或整理空位。</p>
            <h3>
              <MoveRight />
              整理层级
            </h3>
            <p>
              拖住任务文字，在另一条待办的上沿或下沿放开可排序，在中间放开则成为它的子项。也可以点击名称修改所属主题，或拖到侧栏归类。
            </p>
            <h3>
              <ArrowDownWideNarrow />
              子项排序
            </h3>
            <p>
              每组默认按优先级从高到低排列，同档可以自由拖动。拖动打破优先级顺序时，仅这组改为手动排序。点击卡片底部的「手动排序」可恢复自动排序。两种模式都会把已完成项放在末尾。
            </p>
            <h3>
              <GalleryVerticalEnd />
              独立卡片
            </h3>
            <p>
              添加子项时，待办仍留在原主题下。想单独展示某条待办，点它旁边的「…」选择「独立显示为卡片」。要取消显示，点卡片右上角的「…」选择「取消独立卡片」。
            </p>
            <h3>
              <Sun />
              安排今天
            </h3>
            <p>
              点击太阳将待办加入今天。未完成的安排会一直保留，直到手动移出。所有子项完成后，可确认关闭父主题。
            </p>
            <h3>
              <CircleCheck />
              已完成
            </h3>
            <p>
              完成记录按原主题分卡显示。点击绿色勾选框重新打开任务，点击名称编辑，或从「…」中归档。此页的搜索仅查找已完成任务。
            </p>
            <h3>
              <Clock3 />
              延后与归档
            </h3>
            <p>
              在待办的「…」菜单里选择延后或归档，之后只在对应的专属看板中查看和搜索。指定日期到期后，整组回到原位置，主任务加入今天。暂不定期的任务可手动恢复。
            </p>
            <p>归档保留原有完成状态。点击专属卡片中的任务名查看详情，点击「恢复」可放回原位置。</p>
            <h3>
              <Search />
              快捷键
            </h3>
            <p>⌘ / Ctrl + K 搜索　·　⌘ / Ctrl + Z 撤销　·　N 快速记录</p>
          </div>
        )}
      </div>
    </dialog>
  )
}
