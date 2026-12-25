import { createContext, useContext, type MouseEvent, type PointerEvent } from 'react'
import { spaceOf, type Data, type Item, type Shelf, type Space } from './model.ts'

export type ShelfView = Shelf['kind']
export type GroupedView = 'done' | ShelfView
export type DragKind = 'task' | 'card' | 'space'
export type View = 'board' | 'inbox' | 'today' | GroupedView | { topic: string } | { space: string }
export const titles = {
  board: '全部',
  today: '今天',
  later: '延后',
  inbox: '收件箱',
  done: '已完成',
  archive: '已归档',
}

export type MenuType = 'card' | 'task' | 'priority' | 'layout' | 'filter' | 'space' | 'later'
export type Menu = { kind: MenuType; id?: string; anchor: DOMRect }
export type Modal =
  | { kind: 'edit'; item: Item; create?: boolean; slot?: number }
  | { kind: 'space'; space?: Space; initialRootId?: string }
  | { kind: 'assign'; item: Item }
  | { kind: 'postpone' | 'shelfDetail'; item: Item }
  | { kind: 'notice'; title: string; body: string }
  | { kind: 'help' | 'backup' | 'search' | 'appearance' }
  | { kind: 'confirm'; title: string; body: string; confirm: string; danger?: boolean; action: () => void }

export type Actions = {
  data: Data
  view: View
  space?: Space
  visibleCards: ReadonlySet<string>
  go: (view: View) => void
  change: (data: Data, label?: string) => void
  modal: (modal: Modal | null) => void
  popup: (event: MouseEvent, kind: MenuType, id?: string) => void
  drag: (event: PointerEvent, kind: DragKind, id: string) => void
  draggedCardId?: string
  toggle: (item: Item) => void
  remove: (item: Item) => void
  shelve: (item: Item, kind: ShelfView, date?: string | null) => void
  restoreTask: (item: Item, today?: boolean) => void
  create: (parent: Item['parent'], today?: boolean) => void
  update: (item: Item, fields: Partial<Item>, label?: string) => void
  filter: number[]
  hideDone: boolean
  setFilters: (priorities: number[], hideDone: boolean) => void
  clearFilters: () => void
}
export const Workspace = createContext<Actions | null>(null)
export const useApp = () => useContext(Workspace)!

export function isGroupedView(view: unknown): view is GroupedView {
  return view === 'done' || view === 'later' || view === 'archive'
}

// 已完成是任务本身的标记，延后和归档期间由对应的专属视图接管。
export function inGroup(item: Item, view: GroupedView) {
  return item.shelf ? item.shelf.kind === view : view === 'done' && item.done
}

export function pathName(data: Data, item: Item, items = new Map(data.items.map((x) => [x.id, x]))) {
  const names = []
  let p = item.parent
  while (p && p !== 'inbox') {
    const parent = items.get(p)
    if (!parent) break
    if (!parent.shelf || parent.shelf.kind === item.shelf?.kind) names.push(parent.name)
    p = parent.parent
  }
  if (p === 'inbox') names.push('收件箱')
  // 跨空间查看「今天」和搜索结果时，同名的主题也能按路径区分。
  const space = spaceOf(data, item.id)
  if (space) names.push(space.name)
  return names.reverse().join(' / ')
}
