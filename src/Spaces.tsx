import { useRef } from 'react'
import { Check, Ellipsis, FolderOpen, FolderPlus, GripVertical, Plus, Pencil, Trash2 } from 'lucide-react'
import { type Modal, useApp } from './actions.ts'
import { getIcon, palette } from './catalog.ts'
import { ancestors, assignSpace, deleteSpace, saveSpace, spaceOf, type Item, type Space } from './model.ts'
import { SpaceEditor } from './SpaceEditor.tsx'
import './spaces.css'

export function SpaceIcon({ space, size = 17 }: { space: Space; size?: number }) {
  const Icon = getIcon(space.icon)
  const [ink, pale] = palette(space.color)
  return (
    <span className="space-icon" style={{ color: ink, background: pale }}>
      <Icon size={size} />
    </span>
  )
}

export function SpaceNav() {
  const { data, visibleCards, space, view, go, modal, popup, drag } = useApp()
  const spaces = data.spaces ?? []
  const sortable = spaces.length > 1
  const create = () => modal({ kind: 'space' })
  return (
    <section className="space-nav" aria-label="我的空间">
      <div className="topics-head">
        我的空间
        {spaces.length > 0 && (
          <button className="tiny" title="新建空间" aria-label="新建空间" onClick={create}>
            <Plus size={17} />
          </button>
        )}
      </div>
      {spaces.length === 0 && (
        <button className="first-space" onClick={create}>
          <FolderPlus size={17} />
          新建空间
        </button>
      )}
      {spaces.map((s) => {
        const current = space?.id === s.id && typeof view === 'object' && 'space' in view
        return (
          <div key={s.id} className={'space-row' + (current ? ' active' : '')} data-space-target={s.id}>
            <button
              className="space-link"
              aria-label={s.name}
              title={s.name}
              aria-current={current ? 'page' : undefined}
              data-drag={sortable ? 'space' : undefined}
              onPointerDown={(event) => {
                // 触屏保留名称区域的纵向滚动，只用左侧手柄拖动。
                if (event.pointerType === 'touch' && !(event.target as Element).closest('.space-grip')) return
                if (sortable) drag(event, 'space', s.id)
              }}
              onClick={() => go({ space: s.id })}
            >
              {sortable && (
                <span className="space-grip" title="拖动调整空间顺序">
                  <GripVertical size={14} />
                </span>
              )}
              <SpaceIcon space={s} />
              <span>{s.name}</span>
            </button>
            <button
              className="tiny"
              aria-label={s.name + '空间菜单'}
              title="管理空间"
              onClick={(e) => popup(e, 'space', s.id)}
            >
              <span className="nav-number">{s.board.filter((id) => id && visibleCards.has(id)).length}</span>
              <Ellipsis size={16} />
            </button>
          </div>
        )
      })}
    </section>
  )
}

export function SpaceMenu({ id }: { id: string }) {
  const { data, space, view, go, modal, change } = useApp()
  const selected = data.spaces?.find((s) => s.id === id)
  if (!selected) return null
  const remove = () => {
    modal({
      kind: 'confirm',
      title: '删除空间「' + selected.name + '」？',
      body: '只删除空间和它的专属布局。所有主题、待办和备注都会保留，卡片仍可在「全部」中查看。',
      confirm: '删除空间',
      danger: true,
      action: () => {
        change(deleteSpace(data, id), '删除空间')
        if (space?.id === id && typeof view === 'object' && 'space' in view) go('board')
      },
    })
  }
  return (
    <>
      <button onClick={() => modal({ kind: 'space', space: selected })}>
        <Pencil />
        编辑空间
      </button>
      <button className="red" onClick={remove}>
        <Trash2 />
        删除空间
      </button>
    </>
  )
}

export function SpaceForm({ config }: { config: Extract<Modal, { kind: 'space' }> }) {
  const { data, change, go, modal } = useApp()
  // 管理成员是批量编辑。若另一页改动过数据，不用旧的勾选结果覆盖。
  const initial = useRef(data)
  if (initial.current !== data) {
    return <p role="alert">数据已在其他页面更新，请关闭后重新打开空间设置。</p>
  }
  return (
    <SpaceEditor
      data={data}
      space={config.space}
      initialRootId={config.initialRootId}
      onCancel={() => modal(null)}
      onSave={(next, rootIds) => {
        const result = saveSpace(data, next, rootIds)
        change(result, config.space ? '更新空间' : '新建空间')
        go({ space: next.id })
      }}
    />
  )
}

export function AssignDialog({ item }: { item: Item }) {
  const { data, change, modal } = useApp()
  const root = ancestors(data, item.id)[0] ?? item
  const current = spaceOf(data, root.id)
  function choose(target?: Space) {
    const next = assignSpace(data, root.id, target?.id ?? null)
    change(next, target ? '已移入「' + target.name + '」' : '已移出空间')
    modal(null)
  }
  return (
    <div className="assign-space">
      <p>
        「{root.name}」及其全部子项会一起移动。{item.id !== root.id && '当前卡片属于这个顶层主题。'}
      </p>
      <div className="space-choices">
        {(data.spaces ?? []).map((s) => (
          <button
            key={s.id}
            aria-label={s.name}
            aria-pressed={s.id === current?.id}
            onClick={() => choose(s)}
          >
            <SpaceIcon space={s} />
            <span>{s.name}</span>
            {s.id === current?.id && <Check size={16} />}
          </button>
        ))}
        <button aria-pressed={!current} onClick={() => choose()}>
          <span className="space-icon">
            <FolderOpen size={17} />
          </span>
          <span>未归类</span>
          {!current && <Check size={16} />}
        </button>
      </div>
      <button className="add-item" onClick={() => modal({ kind: 'space', initialRootId: root.id })}>
        <Plus size={16} />
        新建空间
      </button>
    </div>
  )
}
