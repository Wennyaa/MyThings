import {
  Ship,
  Rocket,
  Plane,
  BookOpen,
  Mountain,
  Lightbulb,
  Folder,
  BriefcaseBusiness,
  Coffee,
  Leaf,
  Code2,
  Heart,
  House,
  ContactRound,
  MessagesSquare,
  Bot,
  Cpu,
  Workflow,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react'
import type { Data, Item } from './model.ts'

export const palettes = {
  blue: ['#407ef3', '#edf5ff'],
  purple: ['#9062eb', '#f4efff'],
  orange: ['#ec883f', '#fff3e7'],
  green: ['#1cae8a', '#e6f8f1'],
  pink: ['#e76787', '#fff0f4'],
  yellow: ['#e4a022', '#fff7db'],
}

// 键沿用已保存的 icon，推荐色独立于卡片顺序，调整列表不会改变旧主题。
type TopicStyle = { Icon: LucideIcon; label: string; color: keyof typeof palettes }
export const topicStyles: Record<string, TopicStyle> = {
  folder: { Icon: Folder, label: '文件夹', color: 'blue' },
  ship: { Icon: Ship, label: '海运订舱', color: 'blue' },
  client: { Icon: ContactRound, label: '客户管理', color: 'orange' },
  chat: { Icon: MessagesSquare, label: '客户沟通', color: 'green' },
  ai: { Icon: Bot, label: 'AI 助手', color: 'purple' },
  chip: { Icon: Cpu, label: 'AI 模型', color: 'blue' },
  workflow: { Icon: Workflow, label: '自动化流程', color: 'green' },
  sync: { Icon: RefreshCw, label: '数据同步', color: 'orange' },
  rocket: { Icon: Rocket, label: '产品规划', color: 'purple' },
  work: { Icon: BriefcaseBusiness, label: '办公', color: 'pink' },
  plane: { Icon: Plane, label: '旅行计划', color: 'orange' },
  book: { Icon: BookOpen, label: '阅读学习', color: 'green' },
  mountain: { Icon: Mountain, label: '户外运动', color: 'pink' },
  bulb: { Icon: Lightbulb, label: '灵感收集', color: 'yellow' },
  coffee: { Icon: Coffee, label: '休闲', color: 'orange' },
  leaf: { Icon: Leaf, label: '自然', color: 'green' },
  code: { Icon: Code2, label: '开发', color: 'purple' },
  heart: { Icon: Heart, label: '关怀', color: 'pink' },
  home: { Icon: House, label: '家庭', color: 'yellow' },
}
export const colors = Object.keys(palettes)
export const colorName = ['海蓝', '藤紫', '暖橙', '薄荷绿', '玫瑰粉', '琥珀黄']
export const priorities = ['高', '偏高', '中', '偏低', '低']
export const priorityColors = ['#f16065', '#ff9c3a', '#6897f8', '#60c5a0', '#b1bac8']
export function palette(color: string) {
  return Object.hasOwn(palettes, color) ? palettes[color as keyof typeof palettes] : palettes.blue
}
export function getIcon(icon: string) {
  return Object.hasOwn(topicStyles, icon) ? topicStyles[icon].Icon : Folder
}

export function makeItem(parent: Item['parent'], name = ''): Item {
  return {
    id: crypto.randomUUID(),
    parent,
    name,
    priority: 2,
    today: false,
    done: false,
    note: '',
    folded: false,
    icon: 'folder',
    color: 'blue',
  }
}

// 示例与用户条目分开标记，编辑过的内容在清理示例时要保留。
export function initialData(): Data {
  const items: Item[] = []
  const board: string[] = []
  function add(parent: string | null, name: string, props: Partial<Item> = {}) {
    const task = { ...makeItem(parent, name), example: true, ...props }
    items.push(task)
    if (!parent) board.push(task.id)
    return task.id
  }
  const booking = add(null, '自动订舱', { icon: 'ship', priority: 0 })
  const api = add(booking, '船司 API 联调', {
    priority: 0,
    today: true,
    folded: true,
    note: '确认请求参数、订舱回执和异常场景。',
  })
  add(api, '核对箱型映射', { done: true })
  add(api, '验证退单回执', { priority: 0 })
  add(api, '整理异常码说明', { priority: 3 })
  add(booking, '梳理订舱异常场景', { priority: 1 })
  add(booking, '更新 EDI 字段映射', { note: '核对港口代码和危险品字段。' })
  add(booking, '确认接口需求文档', { done: true })
  add(booking, '申请测试账号', { done: true })
  const product = add(null, '产品规划', { icon: 'rocket', color: 'purple' })
  add(product, '整理用户反馈', { priority: 0 })
  add(product, '撰写下一版需求文档', { priority: 1, today: true })
  add(product, '设计补料流程原型', { priority: 2 })
  add(product, '准备产品评审会议', { priority: 3 })
  add(product, '完成竞品调研', { done: true })
  const travel = add(null, '旅行计划', { icon: 'plane', color: 'orange' })
  add(travel, '预订京都住宿', { priority: 1, today: true })
  add(travel, '规划关西五日行程', { note: '京都、奈良、大阪。' })
  add(travel, '收藏当地美食', { priority: 4 })
  add(travel, '购买往返机票', { done: true })
  add(travel, '办理出行签证', { done: true })
  const learn = add(null, '个人成长', { icon: 'book', color: 'green' })
  add(learn, '学习 AI 编程', { priority: 1 })
  add(learn, '阅读《深度工作》', { priority: 2 })
  add(learn, '整理本周读书笔记', { priority: 3 })
  add(learn, '练习英语听力', { done: true })
  const life = add(null, '健康生活', { icon: 'mountain', color: 'pink' })
  add(life, '户外慢跑 5 公里', { priority: 1, today: true })
  add(life, '制定下周健身计划', { priority: 2 })
  add(life, '预约年度体检', { done: true })
  add(life, '购买新的瑜伽垫', { done: true })
  const notes = add(null, '灵感收集', { icon: 'bulb', color: 'yellow' })
  add(notes, '探索自动化工作流', { priority: 2 })
  add(notes, '记录个人博客选题', { priority: 3 })
  add(notes, '收集喜欢的看板设计', { priority: 4 })
  add(notes, '尝试手绘插画', { priority: 4 })
  add('inbox', '整理桌面文件')
  add('inbox', '查看周末的展览信息', { priority: 3 })
  return { version: 1, items, board, collapsed: [], columns: 3, hideDone: false }
}
