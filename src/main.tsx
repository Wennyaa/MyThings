import { useState, useEffect, useCallback, useMemo, useRef, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  LayoutGrid,
  Inbox,
  Sun,
  Clock3,
  Archive,
  CheckCircle2,
  Plus,
  Database,
  Search,
  PanelLeft,
  ChevronDown,
  Columns3,
  SlidersHorizontal,
  Undo2,
  Check,
  X,
  Command,
  HardDrive,
  Ellipsis,
  CircleHelp,
  Palette,
  Menu as MenuIcon,
} from 'lucide-react'
import { useWorkspace } from './useWorkspace.ts'
import {
  Workspace,
  inGroup,
  isGroupedView,
  titles,
  type View,
  type Menu,
  type Modal,
  useApp,
  type Actions,
  type ShelfView,
} from './actions.ts'
import { Board, Detail, Collection } from './Tasks.tsx'
import { ShelfBoard, shelfGroups, type ShelfGroup } from './Shelf.tsx'
import { initialData, palette, makeItem, colors, getIcon } from './catalog.ts'
import {
  type Data,
  type Item,
  updateItem,
  normalChildren,
  normalParent,
  restoreTask,
  shelve,
  shelfTargets,
  localDay,
  deleteItem,
  descendants,
  toggleDone,
  spaceOf,
  compareSpaces,
  setBoardFilters,
} from './model.ts'
import { SpaceIcon, SpaceNav } from './Spaces.tsx'
import { Dialog, Popover } from './Overlays.tsx'
import { downloadData } from './Backup.tsx'
import { useDrag } from './useDrag.ts'
import { initAppearance } from './Appearance.tsx'
import './styles.css'
import './appearance.css'
import './spongebob.css'
import './dreams.css'
import './dream-covers.css'
import './dunhuang.css'
import './night-overlays.css'

const navIcons = {
  board: LayoutGrid,
  inbox: Inbox,
  today: Sun,
  done: CheckCircle2,
  later: Clock3,
  archive: Archive,
}
type Store = ReturnType<typeof useWorkspace>

function Aside({ close }: { close: () => void }) {
  const { data, visibleCards, view, space, go, create, modal, popup } = useApp()
  const counts = {
    board: visibleCards.size,
    inbox: normalChildren(data, 'inbox').filter((t) => !t.done).length,
    today: data.items.filter((t) => !t.shelf && t.today && !t.done).length,
    done: data.items.filter((t) => inGroup(t, 'done')).length,
    later: data.items.filter((t) => inGroup(t, 'later')).length,
    archive: data.items.filter((t) => inGroup(t, 'archive')).length,
  }
  const topics = normalChildren(data, null).filter((t) => !space || spaceOf(data, t.id) === space)
  if (!space && data.spaces?.length) {
    const bySpace = compareSpaces(data)
    topics.sort((a, b) => bySpace(a.id, b.id))
  }
  return (
    <aside>
      <div className="brand">
        <button onClick={() => go('board')}>
          <img src="/logo.svg" width="34" height="34" alt="" />
          MyThings
        </button>
        <button className="tiny mobile" aria-label="关闭侧栏" onClick={close}>
          <X size={18} />
        </button>
      </div>
      <nav aria-label="任务视图">
        {(Object.keys(titles) as Array<keyof typeof titles>).map((id) => {
          const Icon = navIcons[id]
          return (
            <button
              key={id}
              aria-label={titles[id]}
              aria-current={view === id ? 'page' : undefined}
              title={titles[id] + ' · ' + counts[id] + (id === 'board' ? ' 张卡片' : ' 项')}
              data-destination={id === 'inbox' ? 'inbox' : undefined}
              data-view={id}
              className={view === id ? 'active' : ''}
              onClick={() => go(id)}
            >
              <Icon size={16} />
              <span>{titles[id]}</span>
              <span className="nav-number">{counts[id] > 99 ? '99+' : counts[id]}</span>
            </button>
          )
        })}
      </nav>
      <div className="side-browser">
        <SpaceNav />
        <div className="topics-head">
          {space ? '空间内主题' : '我的主题'}
          <button className="tiny" title="添加主题" onClick={() => create(null)}>
            <Plus size={17} />
          </button>
        </div>
        <div className="topic-nav">
          {topics.map((t) => {
            const Icon = getIcon(t.icon)
            return (
              <div
                key={t.id}
                data-destination={t.id}
                className={
                  'side-topic' +
                  (typeof view === 'object' && 'topic' in view && view.topic === t.id ? ' active' : '')
                }
              >
                <button title={t.name} onClick={() => go({ topic: t.id })}>
                  <Icon size={17} color={palette(t.color)[0]} strokeWidth={2.1} />
                  <span className={t.done ? 'done' : ''}>{t.name}</span>
                </button>
                <button className="tiny" title="主题菜单" onClick={(e) => popup(e, 'card', t.id)}>
                  <Ellipsis size={16} />
                </button>
              </div>
            )
          })}
          {!topics.length && (
            <button className="add-item" onClick={() => create(null)}>
              <Plus size={16} />
              添加主题
            </button>
          )}
        </div>
      </div>
      <div className="tools">
        <button onClick={() => modal({ kind: 'backup' })}>
          <Database size={18} />
          数据与备份
        </button>
        <button onClick={() => modal({ kind: 'help' })}>
          <CircleHelp size={18} />
          使用指南
        </button>
      </div>
      <div className="account">
        <span className="avatar">Z</span>
        <div>
          Zaya<small>个人工作区</small>
        </div>
      </div>
    </aside>
  )
}

function Header({
  store,
  toggleSidebar,
  undo,
}: {
  store: Store
  toggleSidebar: () => void
  undo: () => void
}) {
  const { modal, create, view } = useApp()
  const searchLabel = isGroupedView(view) ? '搜索' + titles[view] + '任务' : '搜索主题和待办'
  return (
    <header>
      <button className="tiny toggle-side" aria-label="切换侧栏" title="切换侧栏" onClick={toggleSidebar}>
        <PanelLeft className="desktop" size={19} />
        <MenuIcon className="mobile" size={20} />
      </button>
      <i className="separator" />
      <button className="find" aria-label={searchLabel} onClick={() => modal({ kind: 'search' })}>
        <Search size={17} />
        <span>{searchLabel}</span>
        <kbd>
          <Command size={11} /> K
        </kbd>
      </button>
      <div className="spacer" />
      {store.undoLabel && (
        <button className="tiny" aria-label="撤销" title={'撤销' + store.undoLabel} onClick={undo}>
          <Undo2 size={17} />
        </button>
      )}
      <button className="save-state" onClick={() => modal({ kind: 'backup' })}>
        <HardDrive size={15} />
        {store.status === 'saved' ? '已保存到本地' : store.status === 'saving' ? '保存中…' : '未保存'}
      </button>
      <button
        className="appearance-button"
        aria-label="外观"
        title="外观主题库"
        aria-haspopup="dialog"
        onClick={() => modal({ kind: 'appearance' })}
      >
        <Palette size={17} />
        <span>外观</span>
      </button>
      <i className="separator right" />
      <button className="capture" onClick={() => create('inbox')} title="快速记录到收件箱（N）">
        <Plus size={17} />
        快速记录
      </button>
    </header>
  )
}

function Toolbar({ kind, groups }: { kind: keyof typeof titles; groups: ShelfGroup[] }) {
  const { data, visibleCards, create, popup, filter, hideDone, space } = useApp()
  const grouped = isGroupedView(kind)
  const Icon = navIcons[kind]
  const count = grouped
    ? groups.length + ' 张卡片 · ' + groups.reduce((n, g) => n + g.count, 0) + ' 项'
    : kind === 'board'
      ? (space ?? data).board.filter((id) => id && visibleCards.has(id)).length
      : kind === 'inbox'
        ? normalChildren(data, 'inbox').length
        : data.items.filter((t) => !t.shelf && t.today && !t.done).length
  const active = !!filter.length || hideDone
  return (
    <div className="toolbar">
      <div className="season-scene" aria-hidden="true" />
      <h1 className={space ? 'space-heading' : grouped ? 'shelf-heading' : undefined}>
        {grouped && <Icon size={24} data-view={kind} />}
        {space ? (
          <>
            <SpaceIcon space={space} size={21} />
            <span className="space-name" title={space.name}>
              {space.name}
            </span>
          </>
        ) : (
          titles[kind]
        )}
        <small>{count}</small>
        {space && (
          <button
            aria-label="管理当前空间"
            className="tiny"
            title="管理空间"
            onClick={(e) => popup(e, 'space', space.id)}
          >
            <Ellipsis size={19} />
          </button>
        )}
      </h1>
      <div className="actions">
        <button
          className={'btn' + (active ? ' selected' : '')}
          onClick={(e) => popup(e, 'filter')}
          title="筛选"
        >
          <SlidersHorizontal size={16} />
          <span>筛选</span>
          {active && <i />}
        </button>
        {kind === 'board' && (
          <button className="btn" onClick={(e) => popup(e, 'layout')} title="布局">
            <Columns3 size={16} />
            <span>布局</span>
            <ChevronDown size={13} />
          </button>
        )}
        {!grouped && (
          <button
            className="btn primary"
            onClick={() => create(kind === 'board' ? null : 'inbox', kind === 'today')}
          >
            <Plus size={18} />
            {kind === 'board' ? '新建主题' : '添加待办'}
          </button>
        )}
      </div>
    </div>
  )
}

function App({ store, data }: { store: Store; data: Data }) {
  const [view, setView] = useState<View>(() => {
    const params = new URLSearchParams(location.search)
    const special = params.get('view')
    if (isGroupedView(special)) return special
    const space = params.get('space')
    return space && data.spaces?.some((s) => s.id === space) ? { space } : 'board'
  })
  const [menu, setMenu] = useState<Menu | null>(null)
  const [dialog, setDialog] = useState<Modal | null>(null)
  const [temporaryFilter, setTemporaryFilter] = useState<number[]>([])
  const [toast, notify] = useState('')
  const [destination, setDestination] = useState<View>()
  const [nav, setNav] = useState(() => window.innerWidth > 860)
  const contentRef = useRef<HTMLDivElement>(null)
  const timer = useRef<number>(0)
  const close = useCallback(() => setMenu(null), [])
  const topicId = typeof view === 'object' && 'topic' in view ? view.topic : undefined
  const spaceId = typeof view === 'object' && 'space' in view ? view.space : undefined
  const detail = topicId ? data.items.find((t) => t.id === topicId && !t.shelf) : undefined
  const space = detail ? spaceOf(data, detail.id) : data.spaces?.find((s) => s.id === spaceId)
  const kind = typeof view === 'object' ? 'board' : view
  // 详情没有筛选入口，打开时显示完整主题，返回时再读取看板自己的条件。
  const onBoard = kind === 'board' && !detail
  const filter = onBoard ? ((space ?? data).priorityFilter ?? []) : temporaryFilter
  const hideDone = onBoard
    ? (space?.hideDone ?? data.hideDone)
    : (kind === 'today' || kind === 'inbox') && (data.collectionHideDone ?? data.hideDone)
  const visibleCards = useMemo(() => {
    const hidden = new Set(data.items.filter((t) => t.shelf).map((t) => t.id))
    return new Set(data.board.filter((id): id is string => id !== null && !hidden.has(id)))
  }, [data.items, data.board])
  const groups = useMemo(
    () => (isGroupedView(kind) ? shelfGroups(data, kind, filter) : []),
    [data, kind, filter],
  )
  const currentData = useRef(data)
  currentData.current = data
  function modal(value: Modal | null) {
    close()
    if (innerWidth <= 860) setNav(false)
    setDialog(value)
  }
  function go(next: View) {
    setView(next)
    modal(null)
    setTemporaryFilter([])
    contentRef.current?.scrollTo(0, 0)
  }
  function setFilters(priorityFilter: number[], nextHideDone: boolean) {
    if (onBoard) {
      const next = setBoardFilters(data, { priorityFilter, hideDone: nextHideDone }, spaceId)
      change(next, '调整「' + (space?.name ?? titles.board) + '」筛选')
      return
    }
    setTemporaryFilter(priorityFilter)
    if (nextHideDone !== hideDone) change({ ...data, collectionHideDone: nextHideDone })
  }
  function change(next: Data, label?: string, target?: View) {
    if (data === next) return
    // 确认弹窗打开期间，若另一页保存并触发本页刷新，旧回调不得覆盖新内容。
    if (currentData.current !== data) {
      notify('数据刚刚更新，请再次操作')
      clearTimeout(timer.current)
      timer.current = window.setTimeout(() => notify(''), 3000)
      return
    }
    if (dialog?.kind === 'confirm') modal(null)
    // 首屏已满时，新建主题常常落在视口下方，创建后直接定位到那张卡。
    if (onBoard && label === '新建主题') {
      const previous = new Set(data.board)
      const id = next.board.find((id) => id && !previous.has(id))
      if (id)
        requestAnimationFrame(() =>
          document
            .querySelector('[data-card-id="' + CSS.escape(id) + '"]')
            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }),
        )
    }
    store.change(next, label)
    if (label) {
      clearTimeout(timer.current)
      setDestination(target)
      notify(label)
      timer.current = window.setTimeout(() => notify(''), target ? 4000 : 2500)
    }
  }
  const { active, start } = useDrag(data, change, contentRef, spaceId)
  function create(parent: Item['parent'], today = false) {
    const item = makeItem(parent)
    if (parent === null) {
      const i = visibleCards.size % colors.length
      item.color = colors[i]
    }
    modal({ kind: 'edit', item: { ...item, today }, create: true })
  }
  function remove(item: Item) {
    const nested = descendants(data, item.id)
    if (nested.some((t) => t.shelf)) {
      modal({
        kind: 'notice',
        title: '暂时无法删除',
        body:
          '「' +
          item.name +
          '」下还有延后或已归档的任务。请先在对应页面恢复这些任务，再删除或调整它们的归属。',
      })
      return
    }
    const n = nested.length
    modal({
      kind: 'confirm',
      danger: true,
      title: '删除「' + item.name + '」？',
      body: n ? '将一并删除其下的 ' + n + ' 个子项和关联卡片。' : '删除后可通过撤销或历史备份找回。',
      confirm: '删除',
      action: () => change(deleteItem(data, item.id), '删除条目'),
    })
  }
  function toggle(item: Item) {
    const pending = !item.done && descendants(data, item.id).filter((t) => !t.shelf && !t.done).length
    const action = () => change(toggleDone(data, item.id), item.done ? '重新打开' : '标记完成')
    if (!pending) action()
    else
      modal({
        kind: 'confirm',
        title: '完成「' + item.name + '」？',
        body: '还有 ' + pending + ' 个子项未完成，确认将它们一并标记为已完成吗？',
        confirm: '一并完成',
        action,
      })
  }
  function moveToShelf(item: Item, target: ShelfView, date: string | null = null) {
    const targets = shelfTargets(data, item.id)
    const root = targets[0]
    if (!root) return
    if (target === 'later' && root.shelf?.date === date) {
      modal(null)
      return
    }
    const verb = target === 'archive' ? '归档' : '延后'
    const action = () => {
      const next = shelve(data, root.id, target, date)
      if (next === data && date && date <= localDay()) {
        modal({ kind: 'notice', title: '请选择新的日期', body: '延后日期需晚于今天。' })
        return
      }
      modal(null)
      const label = target === 'archive' ? '任务已归档' : date ? '已延后至 ' + date : '已延后，等待手动恢复'
      change(next, label, target)
    }
    if (targets.length > 1) {
      modal({
        kind: 'confirm',
        title: verb + '「' + root.name + '」？',
        body:
          '将同时' +
          verb +
          ' ' +
          (targets.length - 1) +
          ' 个子项。' +
          (target === 'archive'
            ? '整组保留原来的完成状态。'
            : date
              ? date + ' 整组恢复，仅主任务加入今天。'
              : '整组等待手动恢复。'),
        confirm: '确认' + verb,
        action,
      })
    } else action()
  }
  const actions: Actions = {
    view,
    space,
    data,
    visibleCards,
    go,
    create,
    drag: start,
    draggedCardId: active?.kind === 'card' ? active.id : undefined,
    change,
    modal,
    toggle,
    remove,
    shelve: moveToShelf,
    restoreTask(item, today = false) {
      const id = item.shelf?.root ?? item.id
      const next = restoreTask(data, id, today)
      const root = next.items.find((t) => t.id === id)
      if (!root || next === data) return
      const parent = normalParent(next, root)
      let target: View = 'board'
      if (today) target = 'today'
      else if (parent === 'inbox')
        target = root.done && (next.collectionHideDone ?? next.hideDone) ? 'done' : 'inbox'
      else if (parent) target = { topic: parent }
      modal(null)
      change(next, today ? '已恢复并加入今天' : '已恢复到原位置', target)
    },
    filter,
    hideDone,
    setFilters,
    clearFilters() {
      if (filter.length || hideDone) setFilters([], false)
      close()
    },
    popup(e, kind, id) {
      setMenu({ kind, id, anchor: e.currentTarget.getBoundingClientRect() })
    },
    update(item, fields, label) {
      change(updateItem(data, item.id, label ? { ...fields, example: false } : fields), label)
    },
  }
  useEffect(() => {
    const query = matchMedia('(max-width:860px)')
    const resize = () => setNav(!query.matches)
    query.addEventListener('change', resize)
    return () => {
      clearTimeout(timer.current)
      query.removeEventListener('change', resize)
    }
  }, [])
  useEffect(() => {
    if ((topicId && !detail) || (spaceId && !space)) setView('board')
    document.title = (detail?.name || space?.name || titles[kind]) + ' · MyThings'
    // 同一台机器可用多个标签分别查看不同空间，刷新时带回该空间。
    const url = new URL(location.href)
    if (space) url.searchParams.set('space', space.id)
    else url.searchParams.delete('space')
    if (isGroupedView(kind)) url.searchParams.set('view', kind)
    else url.searchParams.delete('view')
    if (url.href !== location.href) history.replaceState(null, '', url)
  }, [topicId, detail, spaceId, space, kind])
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (dialog || e.isComposing) return
      if (e.key === 'Escape') {
        close()
        if (innerWidth <= 860) setNav(false)
        return
      }
      if ((e.target as HTMLElement)?.closest('input,textarea,select')) return
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        modal({ kind: 'search' })
      } else if (mod && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        store.undo()
        notify('')
      } else if (!mod && !e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        create('inbox')
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  return (
    <Workspace.Provider value={actions}>
      <div className={'app' + (nav ? ' with-side' : '')}>
        {nav && (
          <>
            <div className="shade" onClick={() => setNav(false)} />
            <Aside close={() => setNav(false)} />
          </>
        )}
        <main>
          <Header
            store={store}
            undo={() => {
              notify('')
              store.undo()
            }}
            toggleSidebar={() => setNav(!nav)}
          />
          {store.error && (
            <div className="error" role="alert">
              {store.error}
              <button onClick={() => downloadData(data)}>导出本页</button>
              {store.status === 'conflict' ? (
                <button
                  onClick={() =>
                    modal({
                      kind: 'confirm',
                      title: '加载最新数据？',
                      body: '放弃本页未保存的修改，重新读取本机数据。建议先导出本页。',
                      confirm: '重新加载',
                      action: store.reload,
                    })
                  }
                >
                  重新加载
                </button>
              ) : (
                <button onClick={store.retry}>重试</button>
              )}
            </div>
          )}
          <div className="content" ref={contentRef}>
            {detail ? (
              <Detail item={detail} />
            ) : (
              <>
                <Toolbar kind={kind} groups={groups} />
                {kind === 'board' ? (
                  <Board />
                ) : isGroupedView(kind) ? (
                  <ShelfBoard kind={kind} groups={groups} />
                ) : (
                  <Collection view={kind} />
                )}
              </>
            )}
          </div>
        </main>
        {menu && <Popover menu={menu} close={close} />}
        {dialog && (
          <Dialog
            key={dialog.kind === 'edit' ? dialog.item.id : dialog.kind}
            config={dialog}
            contentRef={contentRef}
          />
        )}
        {toast && toast !== store.undoLabel && !dialog && !active && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
        {toast && store.undoLabel === toast && !dialog && !active && (
          <div className="toast" role="status">
            <Check size={16} />
            {toast}
            {destination && destination !== view && (
              <button
                onClick={() => {
                  go(destination)
                  notify('')
                }}
              >
                查看
              </button>
            )}
            <button
              onClick={() => {
                store.undo()
                notify('')
              }}
            >
              撤销
            </button>
          </div>
        )}
      </div>
    </Workspace.Provider>
  )
}
function Root() {
  const store = useWorkspace(initialData)
  if (!store.data)
    return (
      <div className="loading">
        <img width="40" src="/logo.svg" alt="MyThings" />
        {store.error || '正在读取本地数据…'}
        {store.error && (
          <button className="btn" onClick={store.retry}>
            重新读取
          </button>
        )}
      </div>
    )
  return <App store={store} data={store.data} />
}
initAppearance()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
