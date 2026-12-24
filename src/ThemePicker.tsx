import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { useApp } from './actions.ts'
import { colors, colorName, getIcon, palette, topicStyles } from './catalog.ts'
import { Cover, coverColors } from './Cover.tsx'
import { normalChildren, type Item } from './model.ts'
import { CardProgress } from './Tasks.tsx'
import './theme-picker.css'

const styles = Object.entries(topicStyles)

type Appearance = Pick<Item, 'icon' | 'color'>

export function ThemePicker({
  icon,
  color,
  onChange,
}: Appearance & { onChange: (style: Appearance) => void }) {
  const [original] = useState({ icon, color })
  const [customColor, setCustomColor] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const selected = useRef<HTMLButtonElement>(null)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(false)

  function updateScroll() {
    const el = list.current!
    setAtStart(el.scrollTop < 1)
    setAtEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 1)
  }

  useEffect(() => {
    // 原生 dialog 打开或跨过窄屏断点时，定位原先选中的样式，保留名称框的焦点。
    const observer = new ResizeObserver(() => {
      selected.current?.scrollIntoView({ block: 'nearest' })
      updateScroll()
    })
    observer.observe(list.current!)
    return () => observer.disconnect()
  }, [])

  function scrollPage(direction: number) {
    const el = list.current!
    el.scrollBy({ top: direction * el.clientHeight, behavior: 'smooth' })
  }

  return (
    <section className="theme-picker" role="group" aria-label="主题样式">
      <div className="picker-heading">
        <h3>主题样式</h3>
        <span>{styles.length}</span>
        <button
          type="button"
          className="tiny"
          aria-label="上一页样式"
          disabled={atStart}
          onClick={() => scrollPage(-1)}
        >
          <ChevronUp size={17} />
        </button>
        <button
          type="button"
          className="tiny"
          aria-label="下一页样式"
          disabled={atEnd}
          onClick={() => scrollPage(1)}
        >
          <ChevronDown size={17} />
        </button>
      </div>
      <div className="style-list" ref={list} onScroll={updateScroll}>
        {styles.map(([key, style]) => {
          const active = key === icon
          // 来回比较时保留原样式的配色。手动选色后，所有预览跟随新颜色。
          const preset = key === original.icon ? original.color : style.color
          const tint = customColor ? color : preset
          return (
            <button
              type="button"
              key={key}
              ref={active ? selected : null}
              className="style-option"
              style={coverColors(tint)}
              aria-pressed={active}
              onClick={(e) => {
                e.currentTarget.scrollIntoView({ block: 'nearest' })
                onChange({ icon: key, color: tint })
              }}
            >
              <Cover icon={key} />
              <style.Icon size={17} />
              {style.label}
              {active && (
                <span className="style-check">
                  <Check size={12} />
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="theme-colors" role="group" aria-label="主题色">
        <span>主题色</span>
        {colors.map((key, i) => (
          <button
            type="button"
            key={key}
            aria-label={colorName[i]}
            title={colorName[i]}
            aria-pressed={color === key}
            style={{ background: palette(key)[0] }}
            onClick={() => {
              setCustomColor(true)
              onChange({ icon, color: key })
            }}
          >
            {color === key && <Check size={15} />}
          </button>
        ))}
      </div>
    </section>
  )
}

export function ThemePreview({ item }: { item: Item }) {
  const { data } = useApp()
  const { total, completed } = useMemo(() => {
    const kids = normalChildren(data, item.id)
    return { total: kids.length, completed: kids.filter((kid) => kid.done).length }
  }, [data, item.id])
  const Icon = getIcon(item.icon)
  return (
    <div className="card-head theme-preview" style={coverColors(item.color)} aria-hidden="true">
      <Cover icon={item.icon} />
      <div className="card-meta">
        <div className={'card-title' + (item.done ? ' done' : '')}>
          <Icon size={19} />
          <span>{item.name.trim() || '主题名称'}</span>
        </div>
        <div className="progress-line">
          <CardProgress done={item.done} total={total} completed={completed} />
        </div>
      </div>
    </div>
  )
}
