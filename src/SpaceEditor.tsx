import { useState, type FormEvent } from 'react'
import { Check } from 'lucide-react'
import { colorName, colors, getIcon, palette } from './catalog.ts'
import { children, spaceOf, type Data, type Space } from './model.ts'
import './space-editor.css'

type Props = {
  data: Data
  space?: Space
  initialRootId?: string
  onSave: (space: Space, rootIds: string[]) => void
  onCancel: () => void
}

const spaceIcons = {
  work: '公文包',
  home: '家',
  book: '书本',
  folder: '文件夹',
  heart: '爱心',
  plane: '飞机',
  leaf: '叶子',
  coffee: '咖啡',
  code: '代码',
}

export function SpaceEditor({ data, space, initialRootId, onSave, onCancel }: Props) {
  const spaces = data.spaces ?? []
  const roots = children(data, null)
  const [name, setName] = useState(space?.name ?? '')
  const [icon, setIcon] = useState(space?.icon ?? 'work')
  const [color, setColor] = useState(space?.color ?? colors[spaces.length % colors.length])
  const [selected, setSelected] = useState(() => {
    const ids = new Set<string>()
    for (const root of roots) {
      if (root.id === initialRootId || (space && spaceOf(data, root.id)?.id === space.id)) ids.add(root.id)
    }
    return ids
  })
  const [accent, tint] = palette(color)
  const Preview = getIcon(icon)
  const title = name.trim()
  const duplicate = spaces.some((entry) => entry.id !== space?.id && entry.name.trim() === title)

  function toggle(id: string) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!title || duplicate) return
    const base = space ?? { id: crypto.randomUUID(), board: [], columns: data.columns, hideDone: false }
    // 空间只接收完整的主题树。独立展示的子卡片及其位置由布局逻辑统一处理。
    const rootIds = roots.filter((root) => selected.has(root.id)).map((root) => root.id)
    onSave({ ...base, name: title, icon, color }, rootIds)
  }

  return (
    <form className="space-editor" onSubmit={submit}>
      <div className="name-row">
        <span style={{ background: tint, color: accent }}>
          <Preview size={22} />
        </span>
        <input
          className="field title-field"
          aria-label="空间名称"
          placeholder="输入空间名称"
          value={name}
          autoFocus
          required
          aria-invalid={duplicate}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      {duplicate && (
        <div role="alert" className="red">
          已有同名空间，请换一个名称。
        </div>
      )}
      <div className="appearance" role="group" aria-label="空间图标">
        <span>图标</span>
        <div className="picks">
          {Object.entries(spaceIcons).map(([key, label]) => {
            const Icon = getIcon(key)
            return (
              <button
                key={key}
                type="button"
                aria-label={label}
                title={label}
                aria-pressed={icon === key}
                style={icon === key ? { background: tint, color: accent } : undefined}
                onClick={() => setIcon(key)}
              >
                <Icon size={18} />
              </button>
            )
          })}
        </div>
      </div>
      <div className="appearance" role="group" aria-label="主题色">
        <span>主题色</span>
        <div className="picks">
          {colors.map((key, i) => (
            <button
              key={key}
              type="button"
              aria-label={colorName[i]}
              title={colorName[i]}
              aria-pressed={color === key}
              onClick={() => setColor(key)}
            >
              <span className="swatch" style={{ background: palette(key)[0] }}>
                {color === key && <Check size={15} strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="roots-heading">
        <strong>选择主题</strong>
        <small aria-live="polite">已选 {selected.size} 个</small>
      </div>
      {roots.length ? (
        <>
          <small>选中的主题和子项会一起从原空间移入。</small>
          <div className="roots">
            {roots.map((root) => {
              const current = spaceOf(data, root.id)
              const here = current && current.id === space?.id
              const checked = selected.has(root.id)
              const moving = current && !here && checked
              const Icon = getIcon(root.icon)
              return (
                <label key={root.id}>
                  <input
                    type="checkbox"
                    aria-label={root.name}
                    checked={checked}
                    onChange={() => toggle(root.id)}
                  />
                  <Icon size={16} color={palette(root.color)[0]} />
                  <span>{root.name}</span>
                  <small className={moving ? 'moving' : ''}>
                    {moving
                      ? '从「' + current.name + '」移入'
                      : here && !checked
                        ? '将移出'
                        : (current?.name ?? '未归类')}
                  </small>
                </label>
              )
            })}
          </div>
        </>
      ) : (
        <small>暂无主题，保存后可以在空间里新建主题。</small>
      )}
      <div className="dialog-actions">
        <button className="btn" type="button" onClick={onCancel}>
          取消
        </button>
        <button className="btn primary" type="submit" disabled={!title || duplicate}>
          {space ? '保存' : '创建'}
        </button>
      </div>
    </form>
  )
}
