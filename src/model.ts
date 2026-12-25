export type Shelf = {
  kind: 'later' | 'archive'
  // 同一操作覆盖的整组任务共用发起项 ID，单独处理过的子项保留自己的分组。
  root: string
  date: string | null
  at: number
}

type StatusChange = {
  kind: 'completed' | 'reopened'
  at: number
  // 区分手动勾选和父子联动，回顾时可避免重复统计。
  automatic: boolean
}

export type Item = {
  id: string
  parent: string | null
  name: string
  note: string
  priority: number
  done: boolean
  // 旧任务只记录之后发生的操作，不用导入或首次打开时间补齐历史。
  createdAt?: number
  statusHistory?: StatusChange[]
  today: boolean
  folded: boolean
  color: string
  icon: string
  example?: boolean
  // 只控制本主题的直接子项。旧数据未设置时默认按优先级排列。
  manualOrder?: boolean
  shelf?: Shelf
}

type BoardFilters = {
  hideDone: boolean
  priorityFilter?: number[]
}

export type Space = Partial<BoardFilters> & {
  id: string
  name: string
  icon: string
  color: string
  board: (string | null)[]
  columns: number
}

export type Data = BoardFilters & {
  version: 1
  items: Item[]
  board: (string | null)[]
  columns: number
  collapsed: string[]
  // 「今天」和收件箱沿用共用开关，独立于「全部」和各空间。
  collectionHideDone?: boolean
  // 未使用空间的旧版工作区仍按原格式保存。
  spaces?: Space[]
}

// null 和 inbox 是两棵树的虚拟根，不作为实际条目存储。
type Parent = Item['parent']
const INBOX = 'inbox'
// 每个新占位在 JSON 中至少需要 "null," 五字节，超过本地服务的 16 MiB 上限无需分配。
const MAX_GRID_GAP = Math.floor((16 * 1024 * 1024) / 5)

export function children(data: Data, parent: Parent): Item[] {
  const siblings = data.items.filter((item) => item.parent === parent)
  const manual = data.items.find((item) => item.id === parent)?.manualOrder
  return orderChildren(siblings, parent, manual)
}

function orderChildren(siblings: Item[], parent: Parent, manual?: boolean): Item[] {
  if (!parent || parent === INBOX || siblings.length < 2) return siblings
  // 稳定排序保留同一档内的拖拽顺序。完成状态只影响展示，取消勾选后可回到原位。
  return siblings.sort((a, b) => {
    if (a.done !== b.done) return Number(a.done) - Number(b.done)
    return manual || a.done ? 0 : a.priority - b.priority
  })
}

export function ancestors(data: Data, id: string): Item[] {
  const byId = new Map(data.items.map((item) => [item.id, item]))
  const path: Item[] = []
  let parent = byId.get(id)?.parent
  while (parent && parent !== INBOX) {
    const item = byId.get(parent)
    if (!item) break
    path.push(item)
    parent = item.parent
  }
  return path.reverse()
}

function groupChildren(items: Item[], parentOf = (item: Item) => item.parent) {
  const groups = new Map<Parent, Item[]>()
  for (const item of items) {
    const parent = parentOf(item)
    const siblings = groups.get(parent)
    if (siblings) siblings.push(item)
    else groups.set(parent, [item])
  }
  return groups
}

// 按存储顺序前序遍历，不依赖父项在 items 数组中排在子项之前，也不占用递归调用栈。
export function walk(items: Item[], parent: Parent): Item[] {
  const groups = groupChildren(items)
  const result: Item[] = []
  const stack = (groups.get(parent) ?? []).reverse()
  while (stack.length) {
    const next = stack.pop()!
    result.push(next)
    const nested = groups.get(next.id)
    if (!nested) continue
    for (let i = nested.length - 1; i >= 0; i--) stack.push(nested[i]!)
  }
  return result
}

export function descendants(data: Data, id: string): Item[] {
  return walk(data.items, id)
}

// 子项先于上级恢复时只改变展示层级，不修改原始 parent。按父项优先的顺序一次跳过多层隐藏上级。
type NormalTree = { parentOf: (item: Item) => Parent; groups: Map<Parent, Item[]> }
const normalTrees = new WeakMap<Item[], NormalTree>()
function normalTree({ items }: Data): NormalTree {
  const cached = normalTrees.get(items)
  if (cached) return cached
  const redirects = new Map<string, string>()
  const parentOf = (item: Item) => item.parent && (redirects.get(item.parent) ?? item.parent)
  if (items.some((entry) => entry.shelf)) {
    for (const entry of [...walk(items, null), ...walk(items, INBOX)]) {
      if (entry.shelf) redirects.set(entry.id, parentOf(entry)!)
    }
  }
  // 卡片和任务行都会查询直属项。每个不可变快照只分组一次，按原存储顺序保留手动排序。
  const groups = groupChildren(
    items.filter((item) => !item.shelf),
    parentOf,
  )
  for (const item of items) {
    const siblings = groups.get(item.id)
    if (siblings) orderChildren(siblings, item.id, item.manualOrder)
  }
  const tree = { parentOf, groups }
  normalTrees.set(items, tree)
  return tree
}

export function normalParent(data: Data, item: Item): Parent {
  return normalTree(data).parentOf(item)
}

export function normalChildren(data: Data, parent: Parent): Item[] {
  return normalTree(data).groups.get(parent)?.slice() ?? []
}

// 按本机日历跨日，不能使用 UTC 日期或固定的 24 小时时差。
export function localDay(offset = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function validDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function shelfTargets(data: Data, id: string): Item[] {
  const item = data.items.find((entry) => entry.id === id)
  if (!item || item.parent === null) return []
  // 初次操作仅影响普通子项；改期、转归档或恢复时仅处理原操作组。
  const group = item.shelf?.root
  const root = group ? data.items.find((entry) => entry.id === group) : item
  if (!root) return []
  return [root, ...descendants(data, root.id).filter((entry) => entry.shelf?.root === group)]
}

export function shelve(data: Data, id: string, kind: Shelf['kind'], date: string | null = null): Data {
  const targets = shelfTargets(data, id)
  const root = targets[0]
  if (!root || root.shelf?.kind === 'archive') return data
  if (kind === 'later' && (root.done || root.shelf?.date === date)) return data
  if (date !== null && (kind !== 'later' || !validDay(date) || date <= localDay())) return data
  const shelf: Shelf = { kind, root: root.id, date, at: Date.now() }
  const selected = new Set(targets)
  return {
    ...data,
    items: data.items.map((item) =>
      selected.has(item) ? { ...item, today: false, example: false, shelf } : item,
    ),
  }
}

function restoreGroups(data: Data, roots: Set<string>, today: boolean): Data {
  if (!roots.size) return data
  const items = data.items.map((item) => {
    if (!item.shelf || !roots.has(item.shelf.root)) return item
    const { shelf, ...rest } = item
    return { ...rest, today: today && shelf.root === item.id && !item.done }
  })

  // 多组同时到期只遍历一次父链。已完成的上级也可能比未完成的子项晚恢复。
  const byId = new Map(items.map((item) => [item.id, item]))
  const open = new Set<string>()
  for (const item of items) {
    if (item.shelf || item.done) continue
    let parent = item.parent
    while (parent && parent !== INBOX && !open.has(parent)) {
      open.add(parent)
      parent = byId.get(parent)?.parent ?? null
    }
  }
  return open.size ? mark({ ...data, items }, open, false) : { ...data, items }
}

export function restoreTask(data: Data, id: string, today = false): Data {
  const shelf = data.items.find((item) => item.id === id)?.shelf
  return shelf ? restoreGroups(data, new Set([shelf.root]), today && shelf.kind === 'later') : data
}

export function restoreDue(data: Data, today = localDay()): Data {
  const due = new Set<string>()
  for (const { shelf } of data.items) {
    if (shelf?.kind === 'later' && shelf.date && shelf.date <= today) due.add(shelf.root)
  }
  return restoreGroups(data, due, true)
}

function trimGrid(board: Data['board']) {
  while (board.at(-1) === null) board.pop()
  return board
}

function cardSpaces(data: Data) {
  const result = new Map<string, Space>()
  for (const space of data.spaces ?? []) {
    for (const id of space.board) {
      if (id !== null) result.set(id, space)
    }
  }
  return result
}

// 只有顶层主题的摆放位置决定归属。前序遍历一次即可推导所有后代，包括未独立成卡的条目。
function inheritSpaces(data: Data, placements: Map<string, Space>) {
  const members = new Map<string, Space>()
  for (const { id, parent } of walk(data.items, null)) {
    const space = parent === null ? placements.get(id) : members.get(parent)
    if (space) members.set(id, space)
  }
  return members
}

// 页面可能逐条查询归属，仅对同一个不可变工作区快照复用索引。
const spaceIndex = new WeakMap<Data, Map<string, Space>>()

export function spaceOf(data: Data, id: string): Space | undefined {
  if (!data.spaces?.length) return
  let index = spaceIndex.get(data)
  if (!index) {
    index = inheritSpaces(data, cardSpaces(data))
    spaceIndex.set(data, index)
  }
  return index.get(id)
}

// 同一空间比较为相等，稳定排序会保留各视图原有的相对顺序。未归类和收件箱排最后。
export function compareSpaces(data: Data) {
  const ranks = new Map(data.spaces?.map((space, index) => [space, index]))
  function rank(id?: string) {
    const space = id && spaceOf(data, id)
    return space ? ranks.get(space)! : ranks.size
  }
  return (a?: string, b?: string) => rank(a) - rank(b)
}

// 只重排有卡片的位置，保留「全部」自己的空格和各空间内的相对卡序。
export function boardSlots(data: Data): Data['board'] {
  if (!data.spaces?.length) return [...data.board]
  const cards = data.board.filter((id): id is string => id !== null).sort(compareSpaces(data))
  let index = 0
  return data.board.map((id) => (id === null ? null : cards[index++]))
}

// 同空间的卡片及其两侧的空格都能接收拖动，不能越过其他空间的卡片。
export function cardDropRange(data: Data, slots: Data['board'], id: string) {
  let start = 0
  let end = Infinity
  const compare = compareSpaces(data)
  for (const [index, card] of slots.entries()) {
    if (card === null) continue
    const order = compare(card, id)
    if (order < 0) start = index + 1
    if (order > 0) {
      end = index
      break
    }
  }
  return { start, end }
}

export function moveSpace(data: Data, id: string, targetId: string, position: 'before' | 'after'): Data {
  if (!data.spaces || id === targetId) return data
  const spaces = [...data.spaces]
  const from = spaces.findIndex((space) => space.id === id)
  if (from < 0) return data
  const [moved] = spaces.splice(from, 1)
  const target = spaces.findIndex((space) => space.id === targetId)
  if (target < 0) return data
  const to = position === 'before' ? target : target + 1
  if (from === to) return data
  spaces.splice(to, 0, moved)
  return { ...data, spaces }
}

function layoutSpaces(data: Data, placements: Map<string, Space>): Data {
  if (!data.spaces?.length) return data
  const members = inheritSpaces(data, placements)
  const pending = new Map(data.spaces.map((space) => [space, new Set<string>()]))
  for (const id of data.board) {
    if (id === null) continue
    const owner = members.get(id)
    if (owner) pending.get(owner)!.add(id)
  }
  const spaces = data.spaces.map((space) => {
    // 只清理已移出的卡片，新成员追加在末尾，其他卡片保留自己在空间里的网格位置。
    const remaining = pending.get(space)!
    const board = trimGrid(space.board.map((id) => (id !== null && remaining.delete(id) ? id : null)))
    for (const id of remaining) board.push(id)
    if (board.length === space.board.length && board.every((id, i) => id === space.board[i])) return space
    return { ...space, board }
  })
  return spaces.every((space, i) => space === data.spaces![i]) ? data : { ...data, spaces }
}

export function syncSpaces(data: Data): Data {
  if (!data.spaces?.length) return data
  return layoutSpaces(data, cardSpaces(data))
}

export function saveSpace(data: Data, space: Space, rootIds: string[]): Data {
  if (!isSpace(space)) return data
  const next = { ...space, name: space.name.trim() }
  const spaces = [...(data.spaces ?? [])]
  if (spaces.some((s) => s.id !== next.id && s.name.trim() === next.name)) return data
  const roots = new Set(data.items.filter((item) => item.parent === null).map((item) => item.id))
  if (rootIds.some((id) => !roots.has(id))) return data

  const index = spaces.findIndex((s) => s.id === next.id)
  if (index < 0) spaces.push(next)
  else spaces[index] = next
  // 清单是该空间的最终成员集合。取消勾选只解除归类，不删除主题或修改全局看板。
  const placements = cardSpaces(data)
  for (const [id, owner] of placements) {
    if (owner.id === next.id) placements.delete(id)
  }
  for (const id of rootIds) placements.set(id, next)
  return layoutSpaces({ ...data, spaces }, placements)
}

export function assignSpace(data: Data, rootId: string, spaceId: string | null): Data {
  if (!data.spaces?.length || !data.items.some((item) => item.id === rootId && item.parent === null))
    return data
  const target = data.spaces.find((s) => s.id === spaceId)
  if (spaceId !== null && !target) return data
  const placements = cardSpaces(data)
  if (placements.get(rootId) === target) return data
  if (target) placements.set(rootId, target)
  else placements.delete(rootId)
  return layoutSpaces(data, placements)
}

export function deleteSpace(data: Data, id: string): Data {
  if (!data.spaces?.some((space) => space.id === id)) return data
  return { ...data, spaces: data.spaces.filter((space) => space.id !== id) }
}

export function setBoardFilters(data: Data, filters: BoardFilters, spaceId?: string): Data {
  if (filters.priorityFilter !== undefined && !validPriorityFilter(filters.priorityFilter)) return data
  if (spaceId !== undefined) {
    const spaces = data.spaces
    if (!spaces?.some((s) => s.id === spaceId)) return data
    return { ...data, spaces: spaces.map((s) => (s.id === spaceId ? { ...s, ...filters } : s)) }
  }
  const next = { ...data, ...filters }
  if (filters.hideDone === data.hideDone) return next
  // 旧版共用「隐藏已完成」。首次修改「全部」的开关时，把旧值留给尚未单独设置的页面。
  next.collectionHideDone ??= data.hideDone
  if (data.spaces?.some((s) => s.hideDone === undefined)) {
    next.spaces = data.spaces.map((s) => (s.hideDone === undefined ? { ...s, hideDone: data.hideDone } : s))
  }
  return next
}

function removeCards(data: Data, ids: Set<string>): Data {
  const board = data.board.map((id) => (id !== null && ids.has(id) ? null : id))
  const collapsed = data.collapsed.filter((id) => !ids.has(id))
  return syncSpaces({ ...data, board: trimGrid(board), collapsed })
}

export function moveCard(data: Data, id: string, slot: number, spaceId?: string): Data {
  const space = data.spaces?.find((s) => s.id === spaceId)
  if (spaceId !== undefined && !space) return data
  const current = space?.board ?? boardSlots(data)
  const from = current.indexOf(id)
  if (from < 0 || slot === from || !Number.isSafeInteger(slot) || slot < 0) return data
  if (data.items.some((item) => item.shelf && (item.id === id || item.id === current[slot]))) return data
  if (slot - current.length > MAX_GRID_GAP) return data
  if (!space && data.spaces?.length) {
    const { start, end } = cardDropRange(data, current, id)
    if (slot < start || slot >= end) return data
    // 换位只改这两张卡的存储位置，其他空间原有的网格记录不受影响。
    const target = current[slot]
    if (target) {
      const board = [...data.board]
      board[data.board.indexOf(id)] = target
      board[data.board.indexOf(target)] = id
      return { ...data, board }
    }
  }
  const board = space ? [...current] : current
  while (board.length < slot) board.push(null)
  board[from] = board[slot] ?? null
  board[slot] = id
  trimGrid(board)
  if (space) return { ...data, spaces: data.spaces!.map((s) => (s === space ? { ...s, board } : s)) }
  return { ...data, board }
}

export function setCard(data: Data, id: string, visible: boolean): Data {
  const item = data.items.find((entry) => entry.id === id)
  if (!item || item.shelf || data.board.includes(id) === visible) return data
  if (!visible) return item.parent === null ? data : removeCards(data, new Set([id]))
  if ((ancestors(data, id)[0] ?? item).parent === INBOX) return data
  return syncSpaces({ ...data, board: [...data.board, id] })
}

function mark(data: Data, ids: Set<string>, done: boolean, manualId?: string): Data {
  const at = Date.now()
  return {
    ...data,
    items: data.items.map((item) => {
      if (item.shelf || !ids.has(item.id) || item.done === done) return item
      const change: StatusChange = {
        kind: done ? 'completed' : 'reopened',
        at,
        automatic: item.id !== manualId,
      }
      return { ...item, done, statusHistory: [...(item.statusHistory ?? []), change] }
    }),
  }
}

export function toggleDone(data: Data, id: string): Data {
  const item = data.items.find((entry) => entry.id === id)
  if (!item || item.shelf) return data
  // 只在明确勾选父项时批量完成。重新打开父项不会抹去子项已有的完成进度。
  const related = item.done ? ancestors(data, id) : descendants(data, id)
  return mark(data, new Set([id, ...related.map((entry) => entry.id)]), !item.done, id)
}

export function updateItem(data: Data, id: string, patch: Partial<Item>): Data {
  const current = data.items.find((item) => item.id === id)
  if (!current || current.shelf || patch.shelf !== undefined) return data
  // 表单可能带有整个旧快照，只把可编辑字段合并到状态变更后的条目。
  const { id: _id, parent: _parent, createdAt: _createdAt, statusHistory: _history, ...fields } = patch
  if (!isItem({ ...current, ...fields })) return data
  const next = fields.done !== undefined && fields.done !== current.done ? toggleDone(data, id) : data
  return { ...next, items: next.items.map((item) => (item.id === id ? { ...item, ...fields } : item)) }
}

export function deleteItem(data: Data, id: string): Data {
  if (!data.items.some((item) => item.id === id && !item.shelf)) return data
  const nested = descendants(data, id)
  if (nested.some((item) => item.shelf)) return data
  const ids = new Set([id, ...nested.map((item) => item.id)])
  const items = data.items.filter((item) => !ids.has(item.id))
  return removeCards({ ...data, items }, ids)
}

function validParent(data: Data, parent: Parent) {
  return parent === null || parent === INBOX || data.items.some((item) => item.id === parent && !item.shelf)
}

// 新增及移动共用同一套进度、归属和看板规则。
function attach(before: Data, items: Item[], item: Item): Data {
  let next = { ...before, items }
  const path = ancestors(next, item.id)
  if (!item.done && path.some((ancestor) => ancestor.done)) {
    next = mark(next, new Set(path.map((ancestor) => ancestor.id)), false)
  }
  if ((path[0] ?? item).parent === INBOX) {
    return removeCards(next, new Set([item.id, ...descendants(next, item.id).map((x) => x.id)]))
  }
  // 只有顶层主题必须有卡片。待办的独立显示由用户通过菜单设置，与子项数量无关。
  if (item.parent === null && !next.board.includes(item.id)) {
    next = { ...next, board: [...next.board, item.id] }
    // 子项升为顶层主题时，从移动前的父链继承空间。
    const prior = spaceOf(before, item.id)
    if (prior) return layoutSpaces(next, cardSpaces(before).set(item.id, prior))
  }
  return syncSpaces(next)
}

export function addItem(data: Data, item: Item): Data {
  if (
    !isItem(item) ||
    item.shelf ||
    !validParent(data, item.parent) ||
    data.items.some((x) => x.id === item.id)
  )
    return data
  // 实际提交时才记录创建时间，打开表单和加载示例都不算创建。
  const createdAt = Date.now()
  const added: Item = {
    ...item,
    createdAt,
    statusHistory: item.done ? [{ kind: 'completed', at: createdAt, automatic: false }] : [],
  }
  return attach(data, [...data.items, added], added)
}

// 明确指定落点时按屏幕上的顺序插入。只在未完成项的优先级顺序被打破时切换模式。
function placeInTopic(data: Data, moved: Item, parent: string, beforeId: string | null): Data {
  const siblings = normalChildren(data, parent)
  const from = siblings.findIndex((item) => item.id === moved.id)
  if (from >= 0) siblings.splice(from, 1)
  const position = beforeId === null ? siblings.length : siblings.findIndex((item) => item.id === beforeId)
  const boundary = siblings.filter((item) => !item.done).length
  const to = moved.done ? Math.max(position, boundary) : Math.min(position, boundary)
  if (from === to) return data
  siblings.splice(to, 0, moved)
  const manual = siblings.some((item, i) => i > 0 && !item.done && siblings[i - 1]!.priority > item.priority)

  // 只改写目标同级项占用的位置，其他主题、子树和网格顺序不变。
  let index = 0
  const items = data.items.map((item) => {
    if (item.id === parent && manual && !item.manualOrder) return { ...item, manualOrder: true }
    if (item.id === moved.id || (!item.shelf && normalParent(data, item) === parent))
      return siblings[index++]!
    return item
  })
  return attach(data, items, moved)
}

// undefined 表示仅修改归属，null 表示明确拖到当前序列末尾。
export function moveItem(data: Data, id: string, parent: Parent, beforeId?: string | null): Data {
  const current = data.items.find((item) => item.id === id)
  if (!current || current.shelf || parent === id || beforeId === id || !validParent(data, parent)) return data
  if (
    beforeId != null &&
    !data.items.some((item) => item.id === beforeId && !item.shelf && normalParent(data, item) === parent)
  )
    return data
  // 在临时展示的同级内调序仍保留真实上级。明确更换归属时才修改父引用。
  const sameLevel = normalParent(data, current) === parent
  const moved = sameLevel && beforeId !== undefined ? current : { ...current, parent }
  if (moved.parent !== current.parent) {
    const nested = descendants(data, id)
    const subtree = new Set(nested.map((item) => item.id))
    if (parent && subtree.has(parent)) return data
    // 多层任务分批恢复后，移动中间层不能把仍属于同一延后或归档组的上下级拆开。
    const retained = new Set(parent ? ancestors(data, parent).map((item) => item.id) : [])
    if (nested.some(({ shelf }) => shelf && !subtree.has(shelf.root) && !retained.has(shelf.root)))
      return data
  }
  if (parent && parent !== INBOX && beforeId !== undefined) {
    return placeInTopic(data, moved, parent, beforeId)
  }
  if (current.parent === parent || (sameLevel && beforeId !== undefined)) {
    const siblings = normalChildren(data, parent)
    const index = siblings.indexOf(current)
    if (siblings[index + 1]?.id === (beforeId ?? undefined)) return data
  }
  const items = data.items.filter((item) => item.id !== id)
  const insertAt = beforeId == null ? items.length : items.findIndex((item) => item.id === beforeId)
  items.splice(insertAt, 0, moved)
  return attach(data, items, moved)
}

function record(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input)
}

function validTimestamp(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    Number.isFinite(new Date(value).getTime())
  )
}

function isStatusChange(input: unknown): input is StatusChange {
  return (
    record(input) &&
    (input.kind === 'completed' || input.kind === 'reopened') &&
    validTimestamp(input.at) &&
    typeof input.automatic === 'boolean'
  )
}

function isShelf(input: unknown): input is Shelf {
  return (
    record(input) &&
    (input.kind === 'archive' || input.kind === 'later') &&
    typeof input.root === 'string' &&
    !!input.root.trim() &&
    validTimestamp(input.at) &&
    (input.date === null || (input.kind === 'later' && validDay(input.date)))
  )
}

function validPriority(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 4
}

function validPriorityFilter(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(validPriority) && new Set(value).size === value.length
}

function isItem(input: unknown): input is Item {
  return (
    record(input) &&
    typeof input.id === 'string' &&
    input.id !== INBOX &&
    !!input.id.trim() &&
    (input.parent === null || (typeof input.parent === 'string' && !!input.parent.trim())) &&
    typeof input.name === 'string' &&
    !!input.name.trim() &&
    typeof input.note === 'string' &&
    validPriority(input.priority) &&
    typeof input.done === 'boolean' &&
    (input.createdAt === undefined || validTimestamp(input.createdAt)) &&
    (input.statusHistory === undefined ||
      (Array.isArray(input.statusHistory) && input.statusHistory.every(isStatusChange))) &&
    typeof input.today === 'boolean' &&
    typeof input.folded === 'boolean' &&
    typeof input.icon === 'string' &&
    typeof input.color === 'string' &&
    (input.shelf === undefined ||
      (isShelf(input.shelf) &&
        input.parent !== null &&
        !input.today &&
        !(input.done && input.shelf.kind === 'later' && input.shelf.root === input.id))) &&
    (input.manualOrder === undefined || typeof input.manualOrder === 'boolean') &&
    (input.example === undefined || typeof input.example === 'boolean')
  )
}

// 校验分组归属必须在确认没有循环后执行。允许独立处理过的分支使用自己的状态和恢复日期。
function checkShelves(data: Data, ordered: Item[], byId: Map<string, Item>) {
  const path: string[] = []
  const lineage = new Set<string>()
  for (const item of ordered) {
    while (path.length && path.at(-1) !== item.parent) lineage.delete(path.pop()!)
    const shelf = item.shelf
    if (shelf && shelf.root !== item.id) {
      const group = byId.get(shelf.root)?.shelf
      if (
        !lineage.has(shelf.root) ||
        group?.root !== shelf.root ||
        group.kind !== shelf.kind ||
        group.date !== shelf.date ||
        group.at !== shelf.at
      )
        throw new Error('备份中的归档或延后分组无效')
    } else if (!shelf && !item.done) {
      const parent = normalParent(data, item)
      if (parent && byId.get(parent)?.done) throw new Error('已完成主题中包含未完成条目')
    }
    path.push(item.id)
    lineage.add(item.id)
  }
}

function validColumns(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 6
}

function isSpace(input: unknown): input is Space {
  return (
    record(input) &&
    typeof input.id === 'string' &&
    !!input.id.trim() &&
    typeof input.name === 'string' &&
    !!input.name.trim() &&
    typeof input.icon === 'string' &&
    typeof input.color === 'string' &&
    Array.isArray(input.board) &&
    (input.hideDone === undefined || typeof input.hideDone === 'boolean') &&
    (input.priorityFilter === undefined || validPriorityFilter(input.priorityFilter)) &&
    validColumns(input.columns)
  )
}

function parseSpaces(input: unknown, data: Data, cards: Set<string>): Space[] {
  if (!Array.isArray(input)) throw new Error('备份中的空间列表无效')
  const ids = new Set<string>()
  const names = new Set<string>()
  const spaces: Space[] = []
  const placements = new Map<string, Space>()
  for (const value of input) {
    if (!isSpace(value)) throw new Error('备份中的空间设置无效')
    const space = { ...value, name: value.name.trim() }
    if (ids.has(space.id) || names.has(space.name)) throw new Error('空间标识或名称重复')
    ids.add(space.id)
    names.add(space.name)
    for (const id of space.board) {
      if (id === null) continue
      if (!cards.has(id) || placements.has(id)) throw new Error('空间中包含无效或重复的卡片')
      placements.set(id, space)
    }
    spaces.push(space)
  }
  // 导入不静默搬移或补齐卡片，否则用户可能误以为备份里的空间布局完整。
  const expected = inheritSpaces(data, placements)
  for (const id of cards) {
    if (expected.get(id) !== placements.get(id)) throw new Error('空间中的子卡片缺失或归属错误')
  }
  return spaces
}

export function parseData(input: unknown): Data {
  if (!record(input) || input.version !== 1) throw new Error('不支持的备份版本')
  const { items, board, columns, hideDone, collectionHideDone, priorityFilter, collapsed } = input
  if (
    !Array.isArray(items) ||
    !Array.isArray(board) ||
    !Array.isArray(collapsed) ||
    typeof hideDone !== 'boolean' ||
    (collectionHideDone !== undefined && typeof collectionHideDone !== 'boolean') ||
    (priorityFilter !== undefined && !validPriorityFilter(priorityFilter)) ||
    !validColumns(columns)
  ) {
    throw new Error('备份中的看板设置格式错误')
  }
  const byId = new Map<string, Item>()
  for (const item of items) {
    if (!isItem(item)) throw new Error('备份中的条目字段无效')
    if (byId.has(item.id)) throw new Error('备份中存在重复的条目标识')
    byId.set(item.id, item)
  }
  for (const item of items) {
    if (item.parent === null || item.parent === INBOX) continue
    const parent = byId.get(item.parent)
    if (!parent) throw new Error('备份中的上级主题不存在')
    if (parent.done && !item.done && parent.shelf?.root === item.shelf?.root)
      throw new Error('已完成主题中包含未完成条目')
  }
  // 标识唯一、父引用完整时，不能从任一虚拟根访问的分支一定含有循环。
  const topics = walk(items, null)
  const inbox = walk(items, INBOX)
  const eligible = new Set(topics.map((item) => item.id))
  if (eligible.size + inbox.length !== items.length) throw new Error('主题层级存在循环引用')
  const cards = new Set<string>()
  for (const id of board) {
    if (id === null) continue
    if (!eligible.has(id) || cards.has(id)) throw new Error('看板包含无效或重复的主题卡片')
    cards.add(id)
  }
  if (items.some((item) => item.parent === null && !cards.has(item.id))) throw new Error('看板缺少顶层主题')
  const data: Data = { version: 1, items, board, columns, hideDone, collapsed }
  if (collectionHideDone !== undefined) data.collectionHideDone = collectionHideDone
  if (priorityFilter !== undefined) data.priorityFilter = priorityFilter
  if (items.some((item) => item.shelf)) checkShelves(data, [...topics, ...inbox], byId)
  if (input.spaces !== undefined) data.spaces = parseSpaces(input.spaces, data, cards)
  for (const id of collapsed) {
    if (!cards.delete(id)) throw new Error('折叠卡片引用无效或重复')
  }
  return data
}
