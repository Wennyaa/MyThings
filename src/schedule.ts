import { localDay } from './model.ts'

export function nextMonday() {
  return localDay(7 - ((new Date().getDay() + 6) % 7))
}

export function dateLabel(d: Date) {
  const year = d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + '年'
  return year + (d.getMonth() + 1) + '月' + d.getDate() + '日'
}
