import { useState } from 'react'
import { CalendarDays, Check, PauseCircle, Sunrise } from 'lucide-react'
import { localDay, type Item } from './model.ts'
import { useApp } from './actions.ts'
import { dateLabel, nextMonday } from './schedule.ts'

export function Postpone({ item }: { item: Item }) {
  const { shelve, modal } = useApp()
  const tomorrow = localDay(1)
  const options = [
    { label: '明天', day: tomorrow, Icon: Sunrise },
    { label: '下周一', day: nextMonday(), Icon: CalendarDays },
    { label: '暂不定期', day: null, Icon: PauseCircle },
  ]
  const [date, setDate] = useState(item.shelf?.date ?? '')
  return (
    <form
      className="postpone"
      onSubmit={(e) => {
        e.preventDefault()
        shelve(item, 'later', date)
      }}
    >
      <strong>{item.name}</strong>
      <div className="postpone-options">
        {options.map(({ label, day, Icon }) => (
          <button type="button" key={label} aria-label={label} onClick={() => shelve(item, 'later', day)}>
            <Icon size={18} />
            {label}
            {item.shelf?.date === day && <Check size={15} />}
            <small>{day ? dateLabel(new Date(day + 'T12:00:00')) : '手动恢复'}</small>
          </button>
        ))}
      </div>
      <label>
        指定日期
        <input
          type="date"
          className="field"
          min={tomorrow}
          max="9999-12-31"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      <small>到期自动回到原位置，并加入今天。</small>
      <div className="dialog-actions">
        <button type="button" className="btn" onClick={() => modal(null)}>
          取消
        </button>
        <button type="submit" className="btn primary" disabled={!date || date < tomorrow}>
          确认延后
        </button>
      </div>
    </form>
  )
}
