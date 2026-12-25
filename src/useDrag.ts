import { useEffect, useRef, useState, type PointerEvent as ReactPointer, type RefObject } from 'react'
import type { DragKind } from './actions.ts'
import {
  assignSpace,
  normalChildren,
  normalParent,
  descendants,
  moveCard,
  moveItem,
  moveSpace,
  updateItem,
  type Data,
} from './model.ts'

type Target = {
  el: HTMLElement
  mode: string
  slot?: number
  parent?: string | null
  before?: string | null
  spaceId?: string
}

function targetAt(
  data: Data,
  kind: DragKind,
  x: number,
  y: number,
  blocked: Set<string>,
  rootCard: boolean,
): Target | undefined {
  const hit = document.elementFromPoint(x, y)
  if (kind === 'space') {
    const row = hit?.closest<HTMLElement>('[data-space-target]')
    if (!row || row.classList.contains('drag-source')) return
    const rect = row.getBoundingClientRect()
    const dy = y - (rect.top + rect.height / 2)
    // 恰好落在行中心时按移动方向插入，拖向相邻行中心也能换序。
    const after = Math.abs(dy) < 1 ? row.matches('.drag-source ~ .space-row') : dy > 0
    const neighbor = after ? row.nextElementSibling : row.previousElementSibling
    if (neighbor?.classList.contains('drag-source')) return
    return { el: row, mode: after ? 'after' : 'before', spaceId: row.dataset.spaceTarget }
  }
  if (rootCard) {
    const space = hit?.closest<HTMLElement>('[data-space-target]')
    if (space) return { el: space, mode: 'into', spaceId: space.dataset.spaceTarget }
  }
  const el = hit?.closest<HTMLElement>('[data-slot]')
  if (kind === 'card') return el ? { el, mode: 'grid', slot: Number(el.dataset.slot) } : undefined
  const row = hit?.closest<HTMLElement>('[data-task]')
  if (row) {
    const task = data.items.find((t) => t.id === row.dataset.task)
    if (!task || blocked.has(task.id)) return
    const rect = row.getBoundingClientRect()
    const ratio = (y - rect.top) / rect.height
    if (ratio >= 0.29 && ratio <= 0.71) return { el: row, mode: 'into', parent: task.id }
    const parent = normalParent(data, task)
    const list = normalChildren(data, parent)
    return {
      el: row,
      mode: ratio < 0.29 ? 'before' : 'after',
      parent,
      before: ratio < 0.29 ? task.id : (list[list.indexOf(task) + 1]?.id ?? null),
    }
  }
  const dest = hit?.closest<HTMLElement>('[data-destination]')
  const parent = dest?.dataset.destination
  if (dest && parent && !blocked.has(parent)) return { el: dest, mode: 'into', parent }
}

export function useDrag(
  data: Data,
  change: (next: Data, label?: string) => void,
  contentRef: RefObject<HTMLElement | null>,
  spaceId?: string,
) {
  const [active, setActive] = useState<{ kind: DragKind; id: string } | null>(null)
  const cleanup = useRef<() => void>(() => {})
  useEffect(() => () => cleanup.current(), [data, spaceId])
  function start(e: ReactPointer, kind: DragKind, id: string) {
    if (e.button !== 0 || !e.isPrimary) return
    const interactive = (e.target as HTMLElement).closest('button, input, select, textarea, a')
    if (interactive && !interactive.hasAttribute('data-drag')) return
    const selector = kind === 'space' ? '.space-row' : kind === 'card' ? '.topic-card' : '[data-task]'
    const origin = e.currentTarget.closest<HTMLElement>(selector)
    if (!origin) return
    cleanup.current()
    const sidebar = kind === 'space' ? origin.closest<HTMLElement>('.side-browser') : null
    const lastSpace = sidebar?.querySelector<HTMLElement>('.space-row:last-child')
    const blocked = new Set(kind === 'task' ? [id, ...descendants(data, id).map((x) => x.id)] : [])
    const rootCard = kind === 'card' && data.items.find((t) => t.id === id)?.parent === null
    const rect = origin.getBoundingClientRect()
    const startX = e.clientX,
      startY = e.clientY
    let x = startX,
      y = startY
    let ghost: HTMLElement | undefined
    let target: Target | undefined
    let frame = 0
    function locate() {
      if (!ghost) return
      const h = Math.min(rect.height, 190)
      const left = x - Math.min(startX - rect.left, rect.width - 12)
      const tx = kind === 'task' ? left : Math.max(0, Math.min(left, window.innerWidth - rect.width))
      // 空间行很窄，将副本放到指针上方，让插入线始终可见。
      const ty = kind === 'space' ? y - rect.height - 24 : y - Math.min(startY - rect.top, h - 16)
      ghost.style.transform = 'translate(' + tx + 'px,' + ty + 'px) rotate(1deg)'
      const next = targetAt(data, kind, x, y, blocked, rootCard)
      if (target?.el !== next?.el || target?.mode !== next?.mode) {
        target?.el.removeAttribute('data-drop')
        if (next) next.el.dataset.drop = next.mode
      }
      target = next
    }
    // 拖动空间只滚动侧栏，不改变正在查看的看板位置。
    function scroll() {
      const content = sidebar ?? contentRef.current
      if (!content) return
      const { top, bottom, left, right } = content.getBoundingClientRect()
      const edge = sidebar ? 24 : 55
      let speed = y > bottom - edge ? 12 : y < top + edge ? -12 : 0
      if (speed && x >= left && x <= right && y >= top && y <= bottom) {
        // 空间下方还有主题列表，到最后一个空间就停，避免滚过可放置区域。
        if (lastSpace && speed > 0)
          speed = Math.max(0, Math.min(speed, lastSpace.getBoundingClientRect().bottom - bottom + 3))
        content.scrollBy(0, speed)
        locate()
      }
      frame = requestAnimationFrame(scroll)
    }
    function move(ev: PointerEvent) {
      x = ev.clientX
      y = ev.clientY
      if (!ghost) {
        if (Math.hypot(x - startX, y - startY) < 6) return
        ghost = origin!.cloneNode(true) as HTMLElement
        ghost.classList.add('drag-ghost')
        ghost.setAttribute('aria-hidden', 'true')
        ghost.style.width = rect.width + 'px'
        document.body.appendChild(ghost)
        origin!.classList.add('drag-source')
        document.body.classList.add('dragging')
        setActive({ kind, id })
        frame = requestAnimationFrame(scroll)
      }
      ev.preventDefault()
      locate()
    }
    function cancelClick(ev: Event) {
      ev.preventDefault()
      ev.stopPropagation()
    }
    function stop() {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', stop)
      window.removeEventListener('blur', stop)
      window.removeEventListener('keydown', esc)
      if (ghost) {
        window.addEventListener('click', cancelClick, { capture: true, once: true })
        window.setTimeout(() => window.removeEventListener('click', cancelClick, true), 0)
        cancelAnimationFrame(frame)
        document.body.classList.remove('dragging')
        origin!.classList.remove('drag-source')
        target?.el.removeAttribute('data-drop')
        ghost.remove()
        setActive(null)
      }
      cleanup.current = () => {}
    }
    function esc(e: KeyboardEvent) {
      if (e.key === 'Escape') stop()
    }
    function end(ev: PointerEvent) {
      x = ev.clientX
      y = ev.clientY
      locate()
      stop()
      if (!target) return
      if (kind === 'space') {
        if (target.spaceId && (target.mode === 'before' || target.mode === 'after'))
          change(moveSpace(data, id, target.spaceId, target.mode), '调整空间顺序')
        return
      }
      if (kind === 'card') {
        if (target.spaceId) {
          const destination = data.spaces?.find((s) => s.id === target?.spaceId)
          if (destination) change(assignSpace(data, id, destination.id), '已移入「' + destination.name + '」')
        } else if (target.slot !== undefined) change(moveCard(data, id, target.slot, spaceId), '移动卡片')
        return
      }
      if (target.parent === undefined) return
      // 在当前主题的空白区域松手不指定排序位置，保留原顺序。
      if (target.mode === 'into' && data.items.find((item) => item.id === id)?.parent === target.parent)
        return
      let next = moveItem(data, id, target.parent, target.before)
      if (next === data) return
      let label = '移动待办'
      if (target.parent && target.parent !== 'inbox') {
        const parentId = target.parent
        if (
          next.items.find((t) => t.id === parentId)?.manualOrder &&
          !data.items.find((t) => t.id === parentId)?.manualOrder
        )
          label = '本组已切换为手动排序'
        next = updateItem(next, target.parent, { folded: false })
        next = { ...next, collapsed: next.collapsed.filter((x) => x !== target!.parent) }
      }
      change(updateItem(next, id, { example: false }), label)
    }
    cleanup.current = stop
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', stop)
    window.addEventListener('blur', stop)
    window.addEventListener('keydown', esc)
  }
  return { start, active }
}
