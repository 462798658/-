import { formatDateCN, isIntInRange, shiftKey, todayKey } from './utils'

export const POINTS = {
  reading: 15,
  calcPerPage: 5,
  neatBonus: 1,
}

export const ADMIN_PHONE = '13800000000'
export const ADMIN_PASSWORD = 'admin123'
export const DEMO_PHONE = '13812345678'
export const DEMO_PASSWORD = '123456'
export const ADMIN_ACCOUNT = 'admin'
export const DEMO_ACCOUNT = 'student'

const img = (prompt) =>
  `https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=${encodeURIComponent(prompt)}&image_size=square_hd`

export const makeDefaultGifts = () => [
  {
    id: 'g_astro',
    name: '星空旅人头像',
    type: 'virtual',
    cost: 180,
    stock: null,
    avatar: true,
    image: img('Cute flat vector astronaut portrait avatar for a kids study app, soft mint background, centered, minimal, friendly illustration'),
    desc: '戴上头盔，向知识的宇宙出发。兑换后自动应用为头像。',
    unlock: { type: 'streak', value: 3 },
  },
  {
    id: 'g_sakura',
    name: '樱花少女头像',
    type: 'virtual',
    cost: 320,
    stock: null,
    avatar: true,
    image: img('Cute flat vector girl avatar with sakura flowers and soft pink background, centered, minimal, friendly illustration for a study app'),
    desc: '把春天的气息戴在头像上，学习也温柔起来。',
    unlock: { type: 'streak', value: 7 },
  },
  {
    id: 'g_medal',
    name: '金色学霸勋章',
    type: 'virtual',
    cost: 520,
    stock: null,
    image: img('Golden study achievement medal badge with star and laurel, flat vector icon, isolated on soft cream background'),
    desc: '累计坚持 21 天即可收入勋章陈列柜，永久保留。',
    unlock: { type: 'days', value: 21 },
  },
  {
    id: 'g_notebook',
    name: '布面精装笔记本',
    type: 'physical',
    cost: 300,
    budget: 29,
    stock: 20,
    image: img('Beautiful hardcover notebook stationery product photo, mint green cover, clean white background, soft shadows, minimal'),
    desc: 'A5 布面精装，100g 道林纸，记录每一次坚持。',
    unlock: { type: 'none' },
  },
  {
    id: 'g_stationery',
    name: '文具礼盒套装',
    type: 'physical',
    cost: 600,
    budget: 59,
    stock: 12,
    image: img('Colorful kids stationery gift set with pencils, notebooks and eraser, flat lay product photo, clean white background'),
    desc: '铅笔、橡皮、便签与笔记本，一套配齐。',
    unlock: { type: 'days', value: 7 },
  },
  {
    id: 'g_lamp',
    name: '护眼学习台灯',
    type: 'physical',
    cost: 1200,
    budget: 99,
    stock: 6,
    image: img('Modern eye-care LED desk lamp for students, white and mint colors, product photo on clean light background'),
    desc: '国AA级照度，三档色温，守护每一次夜间学习。',
    unlock: { type: 'days', value: 30 },
  },
  {
    id: 'g_custom',
    name: '终极心愿 · 自选商品',
    type: 'physical',
    cost: 2000,
    budget: 100,
    stock: 99,
    custom: true,
    image: img('Mystery gift box with sparkles and ribbon, flat vector illustration, cream background, warm and inviting'),
    desc: '解锁最高打卡阶梯后开放，可自选 100 元以内心仪好物。',
    unlock: { type: 'ladderMax' },
  },
].map((gift) => ({ isOnShelf: true, imageMediaId: null, ...gift }))

export const makeDefaultLadders = () => [
  {
    id: 'l_7',
    days: 7,
    name: '阅读新星',
    desc: '连续坚持一周，点亮新星勋章。',
    giftId: null,
  },
  {
    id: 'l_21',
    days: 21,
    name: '坚持之星',
    desc: '21 天养成好习惯，获得专属徽章一枚。',
    giftId: 'g_medal',
  },
  {
    id: 'l_30',
    days: 30,
    name: '学习达人',
    desc: '一个月的自律，解锁护眼台灯兑换资格。',
    giftId: 'g_lamp',
  },
  {
    id: 'l_60',
    days: 60,
    name: '自律王者',
    desc: '两个月不间断，开启终极心愿自选奖励。',
    giftId: 'g_custom',
  },
]

export const makeDefaultHomeworkConfig = () => ({
  totalPages: 300,
  mode: 'stages',
  dailyPages: 10,
  stages: [
    { id: 'hs_1', name: '初阶目标', pages: 50, order: 1 },
    { id: 'hs_2', name: '进阶目标', pages: 100, order: 2 },
    { id: 'hs_3', name: '高阶目标', pages: 150, order: 3 },
  ],
  updatedAt: new Date().toISOString(),
})

export const makeDefaultReadingConfig = () => ({
  minMinutes: 30,
  points: POINTS.reading,
  updatedAt: new Date().toISOString(),
})
export const makeDefaultCalcConfig = () => ({
  dailyLimit: 2,
  perSubmit: 1,
  pointsPerPage: POINTS.calcPerPage,
  neatBonus: POINTS.neatBonus,
  updatedAt: new Date().toISOString(),
})

// ---------- 拓展打卡（词语默写 / 日积月累 / 读课文 / 跳绳） ----------
export const EXTRA_FEATURES = [
  {
    key: 'words',
    name: '词语表默写',
    short: '词语默写',
    unit: '课',
    media: 'image',
    icon: 'pen',
    hasPages: true,
    hasNeat: true,
    defaultUnlockDays: 7,
    defaultDailyLimit: 2,
    defaultPoints: 5,
    defaultNeatBonus: 1,
    desc: '每次默写 1 课，每天最多 2 课',
  },
  {
    key: 'accumulation',
    name: '日积月累默写',
    short: '日积月累',
    unit: '单元',
    media: 'image',
    icon: 'book',
    hasPages: true,
    hasNeat: true,
    repeatable: true,
    defaultUnlockDays: 7,
    defaultDailyLimit: 1,
    defaultPoints: 5,
    defaultNeatBonus: 1,
    desc: '每天 1 个单元，可重复默写练习',
  },
  {
    key: 'recitation',
    name: '读课文',
    short: '读课文',
    unit: '课',
    media: 'video',
    icon: 'mic',
    hasPages: true,
    hasNeat: false,
    readTwice: true,
    defaultUnlockDays: 21,
    defaultDailyLimit: 2,
    defaultPoints: 5,
    defaultNeatBonus: 0,
    desc: '每次朗读 1 课，读两遍，每天最多 2 课，不可重复',
  },
  {
    key: 'rope',
    name: '跳绳',
    short: '跳绳',
    unit: '组',
    media: 'image',
    icon: 'rope',
    hasPages: false,
    hasNeat: false,
    defaultUnlockDays: 30,
    defaultDailyLimit: 1,
    defaultPoints: 30,
    defaultNeatBonus: 0,
    defaultGroups: 5,
    defaultNeedReview: true,
    desc: '每天 5 组跳绳 + 长高操，每组 300 个',
  },
]

export const extraFeatureMeta = (key) => EXTRA_FEATURES.find((f) => f.key === key) || null

export const makeDefaultExtraConfig = () => {
  const config = {}
  for (const f of EXTRA_FEATURES) {
    config[f.key] = {
      enabled: true,
      unlockDays: f.defaultUnlockDays,
      dailyLimit: f.defaultDailyLimit,
      points: f.defaultPoints,
      neatBonus: f.defaultNeatBonus,
      ...(f.key === 'rope'
        ? { groups: f.defaultGroups, needReview: f.defaultNeedReview !== false }
        : { milestones: { virtual1: 30, virtual2: 60, ultimate: 90 } }),
    }
  }
  config.updatedAt = new Date().toISOString()
  return config
}

// 旧数据兼容：逐项补齐缺省字段
export function mergeExtraConfig(base, incoming) {
  if (!incoming) return base
  const merged = { ...base }
  for (const f of EXTRA_FEATURES) {
    const b = base[f.key]
    const i = incoming[f.key] || {}
    merged[f.key] = {
      ...b,
      ...i,
      ...(b.milestones ? { milestones: { ...b.milestones, ...(i.milestones || {}) } } : {}),
    }
  }
  merged.updatedAt = incoming.updatedAt || base.updatedAt
  return merged
}

export function extraMilestoneDefs(config, feature) {
  const cfg = config?.[feature]
  if (!cfg || !cfg.milestones) return []
  const { virtual1, virtual2, ultimate } = cfg.milestones
  const list = []
  if (Number(virtual1) > 0) {
    list.push({ key: 'v1', pages: Number(virtual1), type: 'virtual', label: `${virtual1} 页 · 虚拟礼品` })
  }
  if (Number(virtual2) > 0) {
    list.push({ key: 'v2', pages: Number(virtual2), type: 'virtual', label: `${virtual2} 页 · 虚拟礼品` })
  }
  if (Number(ultimate) > 0) {
    list.push({ key: 'v3', pages: Number(ultimate), type: 'ultimate', label: `${ultimate} 页 · 终极自选奖励` })
  }
  return list
}

export function validateExtraConfigForm(meta, form) {
  if (!isIntInRange(form.unlockDays, 1, 3650)) return '解锁天数需为 1-3650 的正整数'
  if (!isIntInRange(form.dailyLimit, 1, 20)) return '每日次数上限需为 1-20 的正整数'
  if (!isIntInRange(form.points, 0, 1000)) return '单次积分需为 0-1000 的整数'
  if (meta.hasNeat && !isIntInRange(form.neatBonus, 0, 1000)) return '字迹工整奖励需为 0-1000 的整数'
  if (meta.key === 'rope' && !isIntInRange(form.groups, 1, 20)) return '跳绳组数需为 1-20 的正整数'
  if (meta.hasPages && form.milestones) {
    const { virtual1, virtual2, ultimate } = form.milestones
    for (const [label, value] of [['虚拟礼品 1', virtual1], ['虚拟礼品 2', virtual2], ['终极大礼', ultimate]]) {
      if (!isIntInRange(value, 0, 100000)) return `${label}页数需为 0-100000 的整数`
    }
    const v1 = Number(virtual1)
    const v2 = Number(virtual2)
    const u = Number(ultimate)
    if (v1 > 0 && v2 > 0 && v2 <= v1) return '第二个虚拟礼品页数需大于第一个'
    if (u > 0 && u <= Math.max(v1, v2)) return '终极大礼页数需大于虚拟礼品页数'
  }
  return null
}

export function homeworkProgress(config, totalPages) {
  const target = config.totalPages
  const stages = [...(config.stages || [])].sort((a, b) => a.order - b.order)
  let cumulative = 0
  const stageViews = stages.map((s) => {
    const start = cumulative
    cumulative += s.pages
    return {
      ...s,
      start,
      threshold: cumulative,
      unlocked: totalPages >= cumulative,
      percent: Math.min(100, Math.round((totalPages / cumulative) * 100)),
    }
  })
  const nextStage = stageViews.find((s) => !s.unlocked) || null
  return {
    target,
    stageViews,
    percent: Math.min(100, Math.round((totalPages / target) * 100)),
    nextStage,
  }
}

export function giftUnlockText(gift, ladders = []) {
  const u = gift.unlock || { type: 'none' }
  if (u.type === 'streak') return `连续打卡 ${u.value} 天解锁`
  if (u.type === 'days') return `累计打卡 ${u.value} 天解锁`
  if (u.type === 'ladderMax') {
    const max = Math.max(0, ...ladders.map((l) => l.days))
    return max ? `解锁最高阶梯（${max} 天）后开放` : '解锁最高阶梯后开放'
  }
  return '无门槛，可直接兑换'
}

export function isGiftUnlocked(gift, user, unlocks, ladders = []) {
  const u = gift.unlock || { type: 'none' }
  if (u.type === 'none') return true
  if (!user) return false
  if (u.type === 'streak') return (user.streakDays || 0) >= u.value
  if (u.type === 'days') return (user.totalDays || 0) >= u.value
  if (u.type === 'ladderMax') {
    const max = Math.max(0, ...ladders.map((l) => l.days))
    const unlocked = unlocks?.ladders || []
    const maxUnlocked = Math.max(0, ...unlocked.map((l) => l.days))
    return max > 0 && maxUnlocked >= max
  }
  return false
}

export function nextLadderInfo(ladders, totalDays) {
  const sorted = [...ladders].sort((a, b) => a.days - b.days)
  const next = sorted.find((l) => l.days > totalDays)
  const prevDays = sorted.filter((l) => l.days <= totalDays).reduce((m, l) => Math.max(m, l.days), 0)
  if (!next) return { next: null, percent: 100, remaining: 0, prevDays }
  const span = next.days - prevDays
  const percent = Math.min(100, Math.round(((totalDays - prevDays) / span) * 100))
  return { next, percent: Math.max(0, percent), remaining: next.days - totalDays, prevDays }
}

export function validateLadderForm(form) {
  if (!isIntInRange(form.days, 1, 3650)) return '累计打卡天数需为 1-3650 的正整数'
  if (!form.name || !form.name.trim()) return '请填写奖励名称'
  if (form.name.trim().length > 20) return '奖励名称不超过 20 个字'
  if ((form.desc || '').length > 60) return '奖励说明不超过 60 个字'
  return null
}

export function validateHomeworkForm(form) {
  if (!isIntInRange(form.totalPages, 1, 10000)) return '累计总页数需为 1-10000 的正整数'
  if (form.mode === 'daily') {
    if (!isIntInRange(form.dailyPages, 1, 100)) return '每日目标页数需为 1-100 的正整数'
  } else {
    if (!form.stages || form.stages.length === 0) return '请至少添加一个任务阶段'
    for (const s of form.stages) {
      if (!s.name || !s.name.trim()) return '请填写阶段名称'
      if (!isIntInRange(s.pages, 1, 10000)) return '阶段页数需为 1-10000 的正整数'
    }
  }
  return null
}

export function validateGiftForm(form, { hasNewImage = false } = {}) {
  if (!form.name || !form.name.trim()) return '请填写礼品名称'
  if (form.name.trim().length > 30) return '礼品名称不超过 30 个字'
  if (!['virtual', 'physical'].includes(form.type)) return '请选择正确的礼品类型'
  if (!isIntInRange(form.cost, 1, 1000000)) return '兑换积分需为 1-1000000 的正整数'
  const image = (form.image || '').trim()
  if (!hasNewImage && !form.imageMediaId) {
    if (!image) return '请选择礼品图片'
    if (image.length > 2048 || !(/^https:\/\/\S+$/.test(image) || /^\/(?!\/)\S+$/.test(image))) {
      return '原图片地址无效，请重新选择图片'
    }
  }
  if ((form.desc || '').length > 120) return '礼品说明不超过 120 个字'
  if (form.type === 'physical') {
    if (form.stock === '' || form.stock === null || form.stock === undefined || !isIntInRange(form.stock, 0, 1000000)) {
      return '库存需为 0-1000000 的整数'
    }
    const budget = Number(form.budget)
    if (!Number.isFinite(budget) || budget <= 0 || budget > 100) return '实物预算需大于 0 且不超过 100 元'
  }
  const unlock = form.unlock || { type: 'none' }
  if (!['none', 'streak', 'days', 'ladderMax'].includes(unlock.type)) return '请选择正确的解锁条件'
  if (['streak', 'days'].includes(unlock.type) && !isIntInRange(unlock.value, 1, 3650)) {
    return '解锁天数需为 1-3650 的正整数'
  }
  return null
}

export function todayRangeLabel() {
  return formatDateCN(todayKey())
}

export function tomorrowKey() {
  return shiftKey(todayKey(), 1)
}

// ---------- 学科复习（语文 / 数学 / 英语） ----------
export const REVIEW_FEATURES = [
  {
    key: 'zh_nb',
    subject: 'zh',
    subjectName: '语文',
    name: '学霸笔记作业本',
    short: '学霸笔记',
    media: 'image',
    icon: 'pen',
    unit: '课',
    defaultUnlockDays: 0,
    defaultWeeklyLimit: 4,
    defaultDailyLimit: 0,
    defaultPoints: 10,
    defaultNeatBonus: 2,
    desc: '学霸笔记作业本一课 10 分，每周最多四次',
  },
  {
    key: 'zh_cy',
    subject: 'zh',
    subjectName: '语文',
    name: '词语表',
    short: '词语表',
    media: 'image',
    icon: 'list',
    unit: '单元',
    defaultUnlockDays: 0,
    defaultWeeklyLimit: 2,
    defaultDailyLimit: 0,
    defaultPoints: 20,
    defaultNeatBonus: 2,
    desc: '词语表一单元 20 分，每周最多 2 次',
  },
  {
    key: 'zh_sj',
    subject: 'zh',
    subjectName: '语文',
    name: '语文试卷',
    short: '语文试卷',
    media: 'image',
    icon: 'file',
    unit: '张',
    defaultUnlockDays: 0,
    defaultWeeklyLimit: 1,
    defaultDailyLimit: 0,
    defaultPoints: 60,
    defaultNeatBonus: 2,
    desc: '语文试卷一张 60 分，每周一次',
  },
  {
    key: 'math_nb',
    subject: 'math',
    subjectName: '数学',
    name: '学霸笔记作业本',
    short: '学霸笔记',
    media: 'image',
    icon: 'pen',
    unit: '课',
    defaultUnlockDays: 0,
    defaultWeeklyLimit: 4,
    defaultDailyLimit: 0,
    defaultPoints: 10,
    defaultNeatBonus: 2,
    desc: '学霸笔记作业本一课 10 分，每周最多四次',
  },
  {
    key: 'math_sj',
    subject: 'math',
    subjectName: '数学',
    name: '数学试卷',
    short: '数学试卷',
    media: 'image',
    icon: 'file',
    unit: '张',
    defaultUnlockDays: 0,
    defaultWeeklyLimit: 1,
    defaultDailyLimit: 0,
    defaultPoints: 60,
    defaultNeatBonus: 2,
    desc: '数学试卷一张 60 分，每周一次',
  },
  {
    key: 'en_53',
    subject: 'en',
    subjectName: '英语',
    name: '53天天练',
    short: '53天天练',
    media: 'image',
    icon: 'pen',
    unit: '课',
    defaultUnlockDays: 0,
    defaultWeeklyLimit: 0,
    defaultDailyLimit: 1,
    defaultPoints: 5,
    defaultNeatBonus: 1,
    desc: '53天天练一课 5 分，每天一课',
  },
  {
    key: 'en_sj',
    subject: 'en',
    subjectName: '英语',
    name: '英语试卷',
    short: '英语试卷',
    media: 'image',
    icon: 'file',
    unit: '张',
    defaultUnlockDays: 0,
    defaultWeeklyLimit: 2,
    defaultDailyLimit: 0,
    defaultPoints: 20,
    defaultNeatBonus: 2,
    desc: '英语试卷一张 20 分，每周两次',
  },
]

export const reviewFeatureMeta = (key) => REVIEW_FEATURES.find((f) => f.key === key) || null

export const REVIEW_SUBJECT_GROUPS = () => [
  { subject: 'zh', subjectName: '语文', keys: REVIEW_FEATURES.filter((f) => f.subject === 'zh').map((f) => f.key) },
  { subject: 'math', subjectName: '数学', keys: REVIEW_FEATURES.filter((f) => f.subject === 'math').map((f) => f.key) },
  { subject: 'en', subjectName: '英语', keys: REVIEW_FEATURES.filter((f) => f.subject === 'en').map((f) => f.key) },
]

export function makeDefaultReviewConfig() {
  const config = {}
  for (const f of REVIEW_FEATURES) {
    config[f.key] = {
      enabled: true,
      unlockDays: f.defaultUnlockDays,
      weeklyLimit: f.defaultWeeklyLimit,
      dailyLimit: f.defaultDailyLimit,
      points: f.defaultPoints,
      neatEnabled: true,
      neatBonus: f.defaultNeatBonus,
    }
  }
  config.updatedAt = new Date().toISOString()
  return config
}

export function mergeReviewConfig(base, incoming) {
  if (!incoming) return base
  const merged = { ...base }
  for (const f of REVIEW_FEATURES) {
    const b = base[f.key] || makeDefaultReviewConfig()[f.key]
    const i = incoming[f.key] || {}
    merged[f.key] = { ...b, ...i, neatEnabled: i.neatEnabled !== undefined ? i.neatEnabled : b.neatEnabled }
  }
  merged.updatedAt = incoming.updatedAt || base.updatedAt
  return merged
}

export function validateReviewConfigForm(form) {
  if (!isIntInRange(form.unlockDays, 0, 3650)) return '解锁天数需为 0-3650 的整数（0 表示默认解锁）'
  if (!isIntInRange(form.weeklyLimit, 0, 20)) return '每周上限需为 0-20 的整数（0 表示不限制）'
  if (!isIntInRange(form.dailyLimit, 0, 20)) return '每日上限需为 0-20 的整数（0 表示不限制）'
  if (!isIntInRange(form.points, 0, 1000)) return '单次积分需为 0-1000 的整数'
  if (!isIntInRange(form.neatBonus, 0, 1000)) return '字迹奖励需为 0-1000 的整数'
  if (Number(form.dailyLimit) > 0 && Number(form.weeklyLimit) > 0 && Number(form.dailyLimit) > Number(form.weeklyLimit)) {
    return '每日上限不能大于每周上限'
  }
  return null
}
