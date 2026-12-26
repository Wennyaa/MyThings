import { Check } from 'lucide-react'
import { useApp } from './actions.ts'

const appearances = [
  { id: 'christmas', name: '圣诞雪夜', colors: ['#164948', '#c03944', '#f1bc62'] },
  { id: 'spongebob', name: '海绵宝宝 · 比奇堡', colors: ['#ffe47e', '#b0e7f4', '#03669c'] },
  { id: 'classic', name: '经典蓝', colors: ['#416cf6', '#90b3ff', '#dbe5ff'] },
  { id: 'apricot', name: '杏色手帐', colors: ['#9e502f', '#edaa70', '#8b9e76'] },
  { id: 'dream-whale', name: '鲸落星河', colors: ['#182146', '#8da6ff', '#ffd28e'] },
  { id: 'dream-rose', name: '玫瑰来信', colors: ['#a42d45', '#e7988b', '#ecce92'] },
  { id: 'dream-cloud', name: '云端列车', colors: ['#7651db', '#c3b7ff', '#ffb9ca'] },
  { id: 'dream-apsara', name: '飞天散花', colors: ['#fbeacf', '#b53f28', '#19675d'] },
  { id: 'dream-deer', name: '月下鹿王', colors: ['#0b2635', '#287875', '#f4c77e'] },
]
const storageKey = 'mythings.appearance'

// 根节点同时覆盖工作区、弹窗和挂在 body 下的拖动副本。外观不进入工作区的保存与撤销队列。
function applyAppearance(id: string | null) {
  const selected = appearances.find((theme) => theme.id === id) ?? appearances[0]
  document.documentElement.dataset.appearance = selected.id
}

export function initAppearance() {
  let saved = null
  try {
    saved = localStorage.getItem(storageKey)
  } catch {
    // 浏览器禁用存储时，当前窗口仍可用默认外观启动。
  }
  applyAppearance(saved)
}

export function AppearanceLibrary() {
  const { modal } = useApp()
  const current = document.documentElement.dataset.appearance
  function select(id: string) {
    applyAppearance(id)
    try {
      localStorage.setItem(storageKey, id)
    } catch {
      // 存储不可用时，保留本页的选择。
    }
    modal(null)
  }
  return (
    <div className="appearance-library">
      {appearances.map(({ id, name, colors }) => (
        <button
          key={id}
          className="appearance-option"
          data-preview={id}
          aria-label={name}
          aria-pressed={id === current}
          onClick={() => select(id)}
        >
          <span className="appearance-sample" aria-hidden="true">
            <span className="sample-banner" />
            <span className="sample-board">
              <i />
              <i />
              <i />
            </span>
          </span>
          <span className="appearance-label">
            {name}
            <span className="appearance-swatches" aria-hidden="true">
              {colors.map((color) => (
                <i key={color} style={{ backgroundColor: color }} />
              ))}
            </span>
          </span>
          {id === current && <Check size={16} className="appearance-check" aria-hidden="true" />}
        </button>
      ))}
    </div>
  )
}
