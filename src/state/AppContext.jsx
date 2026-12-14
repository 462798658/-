import React, { createContext, useContext, useEffect, useState } from 'react'
import { createSeedState, STORAGE_KEY } from '../lib/seed'
import {
  extraFeatureMeta,
  extraMilestoneDefs,
  isGiftUnlocked,
  makeDefaultCalcConfig,
  makeDefaultExtraConfig,
  makeDefaultReadingConfig,
  makeDefaultReviewConfig,
  mergeExtraConfig,
  mergeReviewConfig,
  reviewFeatureMeta,
  validateExtraConfigForm,
  validateGiftForm,
  validateHomeworkForm,
  validateLadderForm,
  validateReviewConfigForm,
  POINTS,
} from '../lib/domain'
import {
  currentWeekKey,
  dateKey,
  isIntInRange,
  nowISO,
  shiftKey,
  todayKey,
  uid,
} from '../lib/utils'
import { clearMedia, deleteMedia, putMedia } from '../lib/media'

const AppCtx = createContext(null)

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.version === 1) {
        parsed.readingConfig = { ...makeDefaultReadingConfig(), ...(parsed.readingConfig || {}) }
        parsed.calcConfig = { ...makeDefaultCalcConfig(), ...(parsed.calcConfig || {}) }
        parsed.extraConfig = mergeExtraConfig(makeDefaultExtraConfig(), parsed.extraConfig)
        parsed.extraCheckins = parsed.extraCheckins || []
        parsed.extraClaims = parsed.extraClaims || []
        parsed.reviewConfig = mergeReviewConfig(makeDefaultReviewConfig(), parsed.reviewConfig)
        parsed.reviewCheckins = parsed.reviewCheckins || []
        parsed.gifts = (parsed.gifts || []).map((gift) => ({ ...gift, isOnShelf: gift.isOnShelf !== false }))
        parsed.users = (parsed.users || []).map((u) => ({
          ...u,
          daysAdjust: Number.isInteger(u.daysAdjust) ? u.daysAdjust : 0,
          account:
            u.account ||
            (u.phone === '13800000000' ? 'admin' : u.phone === '13812345678' ? 'student' : u.phone || u.id),
        }))
        parsed.adjustLogs = parsed.adjustLogs || []
        return parsed
      }
    }
  } catch {
    // ignore broken cache
  }
  const seeded = createSeedState()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded))
  } catch {
    // ignore quota errors
  }
  return seeded
}

function addPoints(draft, userId, delta, type, label, refId) {
  const user = draft.users.find((u) => u.id === userId)
  if (!user || delta === 0) return
  user.points = Math.max(0, user.points + delta)
  draft.pointsLogs.unshift({
    id: uid('pl'),
    userId,
    type,
    label,
    points: delta,
    balanceAfter: user.points,
    refId: refId || null,
    createdAt: nowISO(),
  })
}

function recomputeProgress(draft, userId) {
  const user = draft.users.find((u) => u.id === userId)
  if (!user) return { newLadders: [], newStages: [] }
  const readingDates = draft.readingCheckins.filter((r) => r.userId === userId).map((r) => r.date)
  const calcDates = draft.calcCheckins.filter((c) => c.userId === userId).map((c) => c.date)
  const extraDates = (draft.extraCheckins || [])
    .filter((c) => c.userId === userId && c.status !== 'rejected')
    .map((c) => c.date)
  const reviewDates = (draft.reviewCheckins || []).filter((c) => c.userId === userId).map((c) => c.checkinDate)
  const allDates = [...new Set([...readingDates, ...calcDates, ...extraDates, ...reviewDates])].sort()
  user.totalDays = Math.max(0, allDates.length + (user.daysAdjust || 0))
  user.totalPages = draft.calcCheckins
    .filter((c) => c.userId === userId)
    .reduce((sum, c) => sum + (c.pages || 1), 0)

  const set = new Set(allDates)
  const today = todayKey()
  const yesterday = shiftKey(today, -1)
  let cursor = set.has(today) ? today : set.has(yesterday) ? yesterday : null
  let streak = 0
  while (cursor && set.has(cursor)) {
    streak += 1
    cursor = shiftKey(cursor, -1)
  }
  user.streakDays = streak
  user.lastCheckinDate = allDates.length ? allDates[allDates.length - 1] : null

  if (!draft.unlocks[userId]) draft.unlocks[userId] = { ladders: [], stages: [] }
  const ul = draft.unlocks[userId]
  const newLadders = []
  draft.ladders
    .slice()
    .sort((a, b) => a.days - b.days)
    .forEach((l) => {
      if (user.totalDays >= l.days && !ul.ladders.some((x) => x.id === l.id)) {
        const snap = { ...l, unlockedAt: nowISO() }
        ul.ladders.push(snap)
        newLadders.push(snap)
      }
    })

  const newStages = []
  const hw = draft.homeworkConfig
  if (hw.mode === 'stages') {
    let cumulative = 0
    ;[...hw.stages]
      .sort((a, b) => a.order - b.order)
      .forEach((s) => {
        cumulative += s.pages
        if (user.totalPages >= cumulative && !ul.stages.some((x) => x.stageId === s.id)) {
          const snap = {
            stageId: s.id,
            name: s.name,
            pages: s.pages,
            threshold: cumulative,
            unlockedAt: nowISO(),
          }
          ul.stages.push(snap)
          newStages.push(snap)
        }
      })
  }
  return { newLadders, newStages }
}

export function AppProvider({ children }) {
  const [state, setState] = useState(loadState)
  const [toasts, setToasts] = useState([])
  const [celebration, setCelebration] = useState(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // ignore quota errors
    }
  }, [state])

  const user = state.users.find((u) => u.id === state.session) || null

  const toast = (message, tone = 'default') => {
    const id = uid('t')
    setToasts((list) => [...list, { id, message, tone }])
    setTimeout(() => {
      setToasts((list) => list.filter((t) => t.id !== id))
    }, 2800)
  }

  const dismissToast = (id) => setToasts((list) => list.filter((t) => t.id !== id))
  const dismissCelebration = () => setCelebration(null)

  const notifyUnlocks = (result) => {
    const ladders = result?.newLadders || []
    const stages = result?.newStages || []
    if (ladders.length || stages.length) setCelebration({ ladders, stages })
  }

  // ---------- auth ----------
  const loginWithAccount = (account, password) => {
    const name = (account || '').trim()
    const target = state.users.find((u) => (u.account || '').toLowerCase() === name.toLowerCase())
    if (!target) return { ok: false, message: '账号不存在，请先注册' }
    if (!password) return { ok: false, message: '请输入登录密码' }
    if (target.password !== password) return { ok: false, message: '账号或密码错误' }
    setState((prev) => ({ ...prev, session: target.id }))
    return { ok: true }
  }

  const register = ({ account, password, nickname }) => {
    const name = (account || '').trim()
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(name)) {
      return { ok: false, message: '账号需为 3-20 位字母、数字或下划线' }
    }
    if (state.users.some((u) => (u.account || '').toLowerCase() === name.toLowerCase())) {
      return { ok: false, message: '该账号已注册，请直接登录' }
    }
    if (!password || password.length < 6) return { ok: false, message: '登录密码至少 6 位' }
    if (!nickname || !nickname.trim()) return { ok: false, message: '请填写昵称' }
    const id = uid('u')
    setState((prev) => ({
      ...prev,
      session: id,
      users: [
        ...prev.users,
        {
          id,
          account: name,
          password,
          nickname: nickname.trim().slice(0, 12),
          avatar: null,
          avatarMediaId: null,
          role: 'student',
          points: 0,
          streakDays: 0,
          totalDays: 0,
          daysAdjust: 0,
          totalPages: 0,
          lastCheckinDate: null,
          createdAt: nowISO(),
          ownedAvatars: [],
        },
      ],
    }))
    return { ok: true }
  }

  const logout = () => setState((prev) => ({ ...prev, session: null }))

  // ---------- check-ins ----------
  const completeReading = ({ durationSec, mediaId, mode }) => {
    if (!user) return { ok: false, message: '请先登录' }
    const required = state.readingConfig.minMinutes * 60
    if (!Number.isFinite(durationSec) || durationSec < required) {
      return { ok: false, message: `学习时长不足 ${state.readingConfig.minMinutes} 分钟，暂不能提交` }
    }
    const today = todayKey()
    if (state.readingCheckins.some((r) => r.userId === user.id && r.date === today)) {
      return { ok: false, message: '今日已完成阅读打卡，明天再来吧' }
    }
    const reward = state.readingConfig.points ?? POINTS.reading
    const draft = structuredClone(state)
    const record = {
      id: uid('rd'),
      userId: user.id,
      date: today,
      durationSec: Math.round(durationSec),
      mediaId: mediaId || null,
      mode: mode || 'watch',
      points: reward,
      createdAt: nowISO(),
    }
    draft.readingCheckins.unshift(record)
    addPoints(draft, user.id, reward, 'reading', '阅读打卡', record.id)
    const unlocks = recomputeProgress(draft, user.id)
    setState(draft)
    notifyUnlocks(unlocks)
    return { ok: true, points: reward, record, unlocks }
  }

  const completeCalc = ({ pages, images, review, neatBonus, accuracy }) => {
    if (!user) return { ok: false, message: '请先登录' }
    const today = todayKey()
    const usedPages = state.calcCheckins
      .filter((c) => c.userId === user.id && c.date === today)
      .reduce((s, c) => s + (c.pages || 1), 0)
    const remaining = state.calcConfig.dailyLimit - usedPages
    if (remaining <= 0) return { ok: false, message: '今日计算打卡页数已用完' }
    if (pages > remaining) return { ok: false, message: `今日仅剩 ${remaining} 页可打卡` }
    if (pages > state.calcConfig.perSubmit) {
      return { ok: false, message: `单次最多提交 ${state.calcConfig.perSubmit} 页` }
    }
    if (!images || images.length !== pages) return { ok: false, message: '请上传计算作业图片' }

    const passed = review === 'passed'
    const neat = passed && !!neatBonus
    const perPagePoints = state.calcConfig.pointsPerPage ?? POINTS.calcPerPage
    const neatPoints = state.calcConfig.neatBonus ?? POINTS.neatBonus
    const earned = pages * perPagePoints + (neat ? neatPoints : 0)
    const draft = structuredClone(state)
    const record = {
      id: uid('cc'),
      userId: user.id,
      date: today,
      pages,
      images,
      review,
      neatBonus: neat ? neatPoints : 0,
      accuracy: accuracy || null,
      points: earned,
      createdAt: nowISO(),
    }
    draft.calcCheckins.unshift(record)
    addPoints(draft, user.id, pages * perPagePoints, 'calc', '计算打卡', record.id)
    if (neat) addPoints(draft, user.id, neatPoints, 'handwriting', '字迹奖励', record.id)
    const unlocks = recomputeProgress(draft, user.id)
    setState(draft)
    notifyUnlocks(unlocks)
    return { ok: true, points: earned, record, passed, unlocks }
  }

  // ---------- 拓展打卡 ----------
  const extraConfigOf = (key) => (state.extraConfig || {})[key] || {}

  const isExtraUnlocked = (key) => {
    const cfg = extraConfigOf(key)
    if (!cfg.enabled) return false
    return (user?.totalDays || 0) >= (cfg.unlockDays || 0)
  }

  const extraPagesTotal = (key) =>
    user
      ? state.extraCheckins
          .filter((r) => r.userId === user.id && r.feature === key && r.status !== 'rejected')
          .reduce((s, r) => s + (r.pages || 0), 0)
      : 0

  const extraTodayRecords = (key) =>
    user
      ? state.extraCheckins.filter(
          (r) => r.userId === user.id && r.feature === key && r.date === todayKey() && r.status !== 'rejected',
        )
      : []

  const extraClaimed = (key, milestoneKey) =>
    !!user &&
    state.extraClaims.some((c) => c.userId === user.id && c.feature === key && c.milestoneKey === milestoneKey)

  const completeExtra = (feature, payload = {}) => {
    if (!user) return { ok: false, message: '请先登录' }
    const meta = extraFeatureMeta(feature)
    if (!meta) return { ok: false, message: '该打卡功能不存在' }
    const cfg = extraConfigOf(feature)
    if (!cfg.enabled) return { ok: false, message: '该功能暂未开放' }
    if ((user.totalDays || 0) < cfg.unlockDays) {
      return { ok: false, message: `打卡 ${cfg.unlockDays} 天解锁`, locked: true }
    }
    const today = todayKey()
    const todayRecords = state.extraCheckins.filter(
      (r) => r.userId === user.id && r.feature === feature && r.date === today && r.status !== 'rejected',
    )
    if (todayRecords.length >= cfg.dailyLimit) {
      return { ok: false, message: `今日已完成 ${cfg.dailyLimit} ${meta.unit}，明天再来吧` }
    }

    let pages = 0
    let images = []
    let mediaId = null
    let neat = false
    let lessonName = ''

    if (feature === 'words' || feature === 'accumulation') {
      images = Array.isArray(payload.images) ? payload.images.filter((x) => typeof x === 'string' && x) : []
      if (!images.length) return { ok: false, message: '请上传默写图片' }
      pages = images.length
      neat = cfg.neatBonus > 0 && !!payload.neat
    } else if (feature === 'recitation') {
      lessonName = (payload.lessonName || '').trim()
      if (!lessonName) return { ok: false, message: '请填写课文名称' }
      lessonName = lessonName.slice(0, 20)
      if (!payload.mediaId) return { ok: false, message: '请上传朗读视频' }
      if (!payload.voiceClear) return { ok: false, message: '请确认朗读声音清晰' }
      const duplicated = state.extraCheckins.some(
        (r) => r.userId === user.id && r.feature === 'recitation' && (r.lessonName || '') === lessonName,
      )
      if (duplicated) return { ok: false, message: '该课文已朗读过，请更换课文（不能重复）' }
      mediaId = payload.mediaId
      pages = 1
      neat = false
    } else if (feature === 'rope') {
      images = Array.isArray(payload.images) ? payload.images.filter((x) => typeof x === 'string' && x) : []
      if (images.length !== cfg.groups) {
        return { ok: false, message: `需上传 ${cfg.groups} 组照片，完成全部 ${cfg.groups} 组才能获得积分` }
      }
      pages = cfg.groups
      neat = false
    }

    const basePoints = cfg.points || 0
    const neatPoints = neat ? cfg.neatBonus : 0
    const earned = basePoints + neatPoints
    const needReview = feature === 'rope' && cfg.needReview !== false
    const draft = structuredClone(state)
    const record = {
      id: uid(`ex_${feature}`),
      userId: user.id,
      feature,
      date: today,
      pages,
      images,
      mediaId,
      lessonName,
      neatBonus: neatPoints,
      points: needReview ? 0 : earned,
      pendingPoints: needReview ? earned : 0,
      status: needReview ? 'pending' : 'approved',
      reviewedAt: null,
      createdAt: nowISO(),
    }
    draft.extraCheckins.unshift(record)
    if (!needReview) {
      if (basePoints > 0) addPoints(draft, user.id, basePoints, `extra_${feature}`, meta.name, record.id)
      if (neatPoints > 0) addPoints(draft, user.id, neatPoints, 'handwriting', '字迹奖励', record.id)
    }
    const unlocks = recomputeProgress(draft, user.id)
    setState(draft)
    notifyUnlocks(unlocks)
    return { ok: true, points: earned, record, unlocks, pending: needReview }
  }

  const reviewExtraCheckin = (recordId, approved) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限审核' }
    const record = (state.extraCheckins || []).find((r) => r.id === recordId)
    if (!record) return { ok: false, message: '打卡记录不存在' }
    if ((record.status || 'approved') !== 'pending') return { ok: false, message: '该记录已审核' }
    const meta = extraFeatureMeta(record.feature)
    const draft = structuredClone(state)
    const target = draft.extraCheckins.find((r) => r.id === recordId)
    target.reviewedAt = nowISO()
    target.reviewedBy = user.id
    if (approved) {
      const grant = target.pendingPoints || 0
      target.status = 'approved'
      target.points = grant
      if (grant > 0) addPoints(draft, target.userId, grant, `extra_${target.feature}`, meta ? `${meta.name}（审核通过）` : '拓展打卡', target.id)
    } else {
      target.status = 'rejected'
      target.points = 0
    }
    recomputeProgress(draft, target.userId)
    setState(draft)
    return { ok: true }
  }

  const claimExtraReward = (feature, milestoneKey, payload = {}) => {
    if (!user) return { ok: false, message: '请先登录' }
    const meta = extraFeatureMeta(feature)
    if (!meta) return { ok: false, message: '该打卡功能不存在' }
    const cfg = extraConfigOf(feature)
    if (!cfg.enabled) return { ok: false, message: '该功能暂未开放' }
    const defs = extraMilestoneDefs(state.extraConfig, feature)
    const def = defs.find((d) => d.key === milestoneKey)
    if (!def) return { ok: false, message: '奖励不存在' }
    const pages = state.extraCheckins
      .filter((r) => r.userId === user.id && r.feature === feature)
      .reduce((s, r) => s + (r.pages || 0), 0)
    if (pages < def.pages) return { ok: false, message: `累计还差 ${def.pages - pages} 页才能领取` }
    if (state.extraClaims.some((c) => c.userId === user.id && c.feature === feature && c.milestoneKey === milestoneKey)) {
      return { ok: false, message: '该奖励已领取' }
    }

    const draft = structuredClone(state)
    const orderId = uid('od')

    if (def.type === 'virtual') {
      const order = {
        id: orderId,
        userId: user.id,
        giftId: null,
        giftName: `${meta.name} · ${def.pages}页虚拟礼品`,
        giftType: 'virtual',
        cost: 0,
        status: '已发放',
        createdAt: nowISO(),
        reviewedAt: nowISO(),
        completedAt: nowISO(),
        remark: '拓展打卡里程碑虚拟礼品，系统自动发放',
        source: 'extra',
      }
      draft.orders.unshift(order)
      draft.extraClaims.unshift({
        id: uid('ec'),
        userId: user.id,
        feature,
        milestoneKey,
        pages: def.pages,
        type: 'virtual',
        orderId,
        createdAt: nowISO(),
      })
      setState(draft)
      return { ok: true, order, type: 'virtual' }
    }

    // 终极大礼：100 元内自选商品，拍照上传下单兑换
    const name = (payload.name || '').trim()
    if (!name) return { ok: false, message: '请填写商品名称' }
    const price = Number(payload.price)
    if (!Number.isFinite(price) || price <= 0) return { ok: false, message: '请填写正确的商品价格' }
    if (price > 100) return { ok: false, message: '超出预算，商品价格需在 100 元以内' }
    if (!payload.screenshotMediaId) return { ok: false, message: '请上传商品截图' }
    if (!payload.addressId) return { ok: false, message: '请选择收货地址' }
    const address = state.addresses.find((a) => a.id === payload.addressId && a.userId === user.id)
    if (!address) return { ok: false, message: '收货地址不存在，请重新选择' }

    const customItemId = uid('ci')
    const order = {
      id: orderId,
      userId: user.id,
      giftId: null,
      giftName: `自选商品 · ${name.slice(0, 30)}`,
      giftType: 'physical',
      cost: 0,
      status: '待审核',
      createdAt: nowISO(),
      reviewedAt: null,
      completedAt: null,
      remark: '',
      address: { ...address },
      isCustom: true,
      customItemId,
      logisticsId: null,
      source: 'extra',
    }
    const customItem = {
      id: customItemId,
      orderId,
      userId: user.id,
      name: name.slice(0, 30),
      price,
      screenshotMediaId: payload.screenshotMediaId,
      link: (payload.link || '').trim(),
      status: '待审核',
      createdAt: nowISO(),
    }
    draft.orders.unshift(order)
    draft.customItems.unshift(customItem)
    draft.extraClaims.unshift({
      id: uid('ec'),
      userId: user.id,
      feature,
      milestoneKey,
      pages: def.pages,
      type: 'ultimate',
      orderId,
      createdAt: nowISO(),
    })
    setState(draft)
    return { ok: true, order, type: 'ultimate' }
  }

  const saveExtraConfig = (feature, form) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限修改规则' }
    const meta = extraFeatureMeta(feature)
    if (!meta) return { ok: false, message: '该打卡功能不存在' }
    const error = validateExtraConfigForm(meta, form)
    if (error) return { ok: false, message: error }
    const draft = structuredClone(state)
    const next = {
      enabled: form.enabled !== false,
      unlockDays: Number(form.unlockDays),
      dailyLimit: Number(form.dailyLimit),
      points: Number(form.points),
      ...(meta.hasNeat ? { neatBonus: Number(form.neatBonus) } : {}),
      ...(feature === 'rope' ? { groups: Number(form.groups), needReview: form.needReview !== false } : {}),
      ...(meta.hasPages && form.milestones
        ? {
            milestones: {
              virtual1: Number(form.milestones.virtual1),
              virtual2: Number(form.milestones.virtual2),
              ultimate: Number(form.milestones.ultimate),
            },
          }
        : {}),
    }
    draft.extraConfig = { ...draft.extraConfig, [feature]: next, updatedAt: nowISO() }
    setState(draft)
    return { ok: true }
  }

  // ---------- 学科复习 ----------
  const reviewConfigOf = (key) => (state.reviewConfig || {})[key] || {}

  const isReviewUnlocked = (key) => {
    const cfg = reviewConfigOf(key)
    if (!cfg.enabled) return false
    return (user?.totalDays || 0) >= (cfg.unlockDays || 0)
  }

  const reviewTodayCount = (key) =>
    user
      ? state.reviewCheckins.filter((r) => r.userId === user.id && r.featureKey === key && r.checkinDate === todayKey()).length
      : 0

  const reviewWeekCount = (key) =>
    user
      ? state.reviewCheckins.filter((r) => r.userId === user.id && r.featureKey === key && r.weekKey === currentWeekKey()).length
      : 0

  const completeReview = (featureKey, payload = {}) => {
    if (!user) return { ok: false, message: '请先登录' }
    const meta = reviewFeatureMeta(featureKey)
    if (!meta) return { ok: false, message: '该复习功能不存在' }
    const cfg = reviewConfigOf(featureKey)
    if (!cfg.enabled) return { ok: false, message: '该复习项暂未开放' }
    if ((user.totalDays || 0) < (cfg.unlockDays || 0)) {
      return { ok: false, message: `累计打卡 ${cfg.unlockDays} 天后解锁`, locked: true }
    }

    const images = Array.isArray(payload.images) ? payload.images.filter((x) => typeof x === 'string' && x) : []
    if (!images.length) return { ok: false, message: '请先上传作业照片' }

    const weeklyLimit = cfg.weeklyLimit || 0
    const dailyLimit = cfg.dailyLimit || 0
    const todayCount = reviewTodayCount(featureKey)
    const weekCount = reviewWeekCount(featureKey)

    if (dailyLimit > 0 && todayCount >= dailyLimit) {
      return { ok: false, message: `今日已用完（限 ${dailyLimit} 次），明天再来吧` }
    }
    if (weeklyLimit > 0 && weekCount >= weeklyLimit) {
      return { ok: false, message: `本周已用完（限 ${weeklyLimit} 次），下周一自动重置` }
    }

    // 字迹审核：前端模拟，约 70% 概率工整
    const neat = !!cfg.neatEnabled && cfg.neatBonus > 0 && Math.random() < 0.7

    const basePoints = cfg.points || 0
    const neatPoints = neat ? cfg.neatBonus : 0
    const earned = basePoints + neatPoints

    const note = (payload.note || '').trim().slice(0, 30)
    const today = todayKey()
    const weekKey = currentWeekKey()
    const pages = images.length

    const draft = structuredClone(state)
    const record = {
      id: uid(`rv_${featureKey}`),
      userId: user.id,
      featureKey,
      subject: meta.subject,
      unitLabel: meta.name,
      note,
      pages,
      images,
      neatPassed: neat,
      neatBonus: neatPoints,
      points: earned,
      checkinDate: today,
      weekKey,
      createdAt: nowISO(),
    }
    draft.reviewCheckins = draft.reviewCheckins || []
    draft.reviewCheckins.unshift(record)
    if (basePoints > 0) addPoints(draft, user.id, basePoints, `review_${featureKey}`, `学科复习 · ${meta.subjectName} · ${meta.name}`, record.id)
    if (neatPoints > 0) addPoints(draft, user.id, neatPoints, 'handwriting', '字迹奖励', record.id)
    const unlocks = recomputeProgress(draft, user.id)
    setState(draft)
    notifyUnlocks(unlocks)
    return { ok: true, points: earned, record, unlocks }
  }

  const saveReviewConfig = (featureKey, form) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限修改规则' }
    const meta = reviewFeatureMeta(featureKey)
    if (!meta) return { ok: false, message: '该复习功能不存在' }
    const error = validateReviewConfigForm(form)
    if (error) return { ok: false, message: error }
    const draft = structuredClone(state)
    const next = {
      enabled: form.enabled !== false,
      unlockDays: Number(form.unlockDays),
      weeklyLimit: Number(form.weeklyLimit),
      dailyLimit: Number(form.dailyLimit),
      points: Number(form.points),
      neatEnabled: form.neatEnabled !== false,
      neatBonus: Number(form.neatBonus),
    }
    draft.reviewConfig = { ...draft.reviewConfig, [featureKey]: next, updatedAt: nowISO() }
    setState(draft)
    return { ok: true }
  }

  // ---------- 账户调整（管理员） ----------
  const adjustUser = ({ userId, pointsDelta, daysDelta, reason }) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限调整账户' }
    const target = state.users.find((u) => u.id === userId)
    if (!target) return { ok: false, message: '学员不存在' }
    const p = Number(pointsDelta || 0)
    const d = Number(daysDelta || 0)
    if (!Number.isInteger(p)) return { ok: false, message: '积分调整需为整数' }
    if (!Number.isInteger(d)) return { ok: false, message: '打卡天数调整需为整数' }
    if (p === 0 && d === 0) return { ok: false, message: '请填写积分或打卡天数的调整值' }
    if (target.points + p < 0) {
      return { ok: false, message: `调整后积分不能为负数（当前 ${target.points} 分）` }
    }
    if (target.totalDays + d < 0) {
      return { ok: false, message: `调整后累计打卡不能为负数（当前 ${target.totalDays} 天）` }
    }
    const draft = structuredClone(state)
    const t = draft.users.find((u) => u.id === userId)
    t.daysAdjust = (t.daysAdjust || 0) + d
    if (p !== 0) addPoints(draft, userId, p, 'adjust', reason?.trim() ? reason.trim().slice(0, 30) : '管理员调整积分')
    const unlocks = recomputeProgress(draft, userId)
    draft.adjustLogs = draft.adjustLogs || []
    draft.adjustLogs.unshift({
      id: uid('adj'),
      userId,
      adminId: user.id,
      pointsDelta: p,
      daysDelta: d,
      reason: (reason || '').trim().slice(0, 30),
      pointsAfter: t.points,
      daysAfter: t.totalDays,
      createdAt: nowISO(),
    })
    setState(draft)
    notifyUnlocks(unlocks)
    return { ok: true }
  }

  // ---------- 密码管理（管理员） ----------
  const changeOwnPassword = ({ oldPassword, newPassword }) => {
    if (!user) return { ok: false, message: '请先登录' }
    if (user.role !== 'admin') return { ok: false, message: '无权限修改密码' }
    if (!oldPassword) return { ok: false, message: '请输入原密码' }
    if (user.password !== oldPassword) return { ok: false, message: '原密码不正确' }
    if (!newPassword || newPassword.length < 6) return { ok: false, message: '新密码至少 6 位' }
    if (newPassword === oldPassword) return { ok: false, message: '新密码不能与原密码相同' }
    const draft = structuredClone(state)
    draft.users.find((u) => u.id === user.id).password = newPassword
    setState(draft)
    return { ok: true }
  }

  const resetUserPassword = ({ userId, newPassword }) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限执行该操作' }
    const target = state.users.find((u) => u.id === userId)
    if (!target) return { ok: false, message: '学员不存在' }
    if (!newPassword || newPassword.length < 6) return { ok: false, message: '新密码至少 6 位' }
    if (newPassword === target.password) return { ok: false, message: '新密码不能与原密码相同' }
    const draft = structuredClone(state)
    draft.users.find((u) => u.id === userId).password = newPassword
    setState(draft)
    return { ok: true }
  }

  // ---------- gifts & orders ----------
  const redeemVirtual = (giftId) => {
    if (!user) return { ok: false, message: '请先登录' }
    const gift = state.gifts.find((g) => g.id === giftId)
    if (!gift) return { ok: false, message: '礼品不存在' }
    if (gift.isOnShelf === false) return { ok: false, message: '该礼品已下架，暂无法兑换' }
    if (gift.type !== 'virtual') return { ok: false, message: '礼品类型不正确' }
    const unlocks = state.unlocks[user.id]
    if (!isGiftUnlocked(gift, user, unlocks, state.ladders)) {
      return { ok: false, message: '尚未满足该礼品的解锁条件' }
    }
    if (user.points < gift.cost) return { ok: false, message: `积分不足，还需 ${gift.cost - user.points} 积分` }
    if (user.ownedAvatars?.includes(gift.id)) return { ok: false, message: '该装扮已拥有，无需重复兑换' }
    const draft = structuredClone(state)
    const me = draft.users.find((u) => u.id === user.id)
    me.ownedAvatars = [...(me.ownedAvatars || []), gift.id]
    if (gift.avatar) {
      me.avatarMediaId = gift.imageMediaId || null
      me.avatar = gift.imageMediaId ? null : gift.image
    }
    const order = {
      id: uid('od'),
      userId: user.id,
      giftId: gift.id,
      giftName: gift.name,
      giftType: 'virtual',
      cost: gift.cost,
      status: '已发放',
      createdAt: nowISO(),
      reviewedAt: nowISO(),
      completedAt: nowISO(),
      remark: '系统自动发放',
    }
    draft.orders.unshift(order)
    addPoints(draft, user.id, -gift.cost, 'virtual_redeem', `兑换 ${gift.name}`, order.id)
    setState(draft)
    return { ok: true, order, points: gift.cost }
  }

  const redeemPhysical = (giftId, addressId, customData) => {
    if (!user) return { ok: false, message: '请先登录' }
    const gift = state.gifts.find((g) => g.id === giftId)
    if (!gift) return { ok: false, message: '礼品不存在' }
    if (gift.isOnShelf === false) return { ok: false, message: '该礼品已下架，暂无法兑换' }
    if (gift.type !== 'physical') return { ok: false, message: '礼品类型不正确' }
    const unlocks = state.unlocks[user.id]
    if (!isGiftUnlocked(gift, user, unlocks, state.ladders)) {
      return { ok: false, message: '尚未满足该礼品的解锁条件' }
    }
    if (!addressId) return { ok: false, message: '请先选择收货地址' }
    const address = state.addresses.find((a) => a.id === addressId && a.userId === user.id)
    if (!address) return { ok: false, message: '收货地址不存在，请重新选择' }
    if (user.points < gift.cost) return { ok: false, message: `积分不足，还需 ${gift.cost - user.points} 积分` }
    if (gift.stock !== null && gift.stock <= 0) return { ok: false, message: '礼品库存不足，暂无法兑换' }

    let custom = null
    if (gift.custom) {
      if (!customData?.name || !customData.name.trim()) return { ok: false, message: '请填写商品名称' }
      const price = Number(customData.price)
      if (!Number.isFinite(price) || price <= 0) return { ok: false, message: '请填写正确的商品价格' }
      if (price > 100) return { ok: false, message: '超出预算，商品价格需在 100 元以内' }
      if (!customData.screenshotMediaId) return { ok: false, message: '请上传商品截图' }
      custom = {
        name: customData.name.trim(),
        price,
        screenshotMediaId: customData.screenshotMediaId,
        link: (customData.link || '').trim(),
      }
    }

    const draft = structuredClone(state)
    const me = draft.users.find((u) => u.id === user.id)
    const giftDraft = draft.gifts.find((g) => g.id === gift.id)
    if (giftDraft.stock !== null) giftDraft.stock = Math.max(0, giftDraft.stock - 1)
    const orderId = uid('od')
    const order = {
      id: orderId,
      userId: user.id,
      giftId: gift.id,
      giftName: gift.custom ? `自选商品 · ${custom.name}` : gift.name,
      giftType: 'physical',
      cost: gift.cost,
      status: '待审核',
      createdAt: nowISO(),
      reviewedAt: null,
      completedAt: null,
      remark: '',
      address: { ...address },
      isCustom: !!gift.custom,
      customItemId: null,
      logisticsId: null,
    }
    if (custom) {
      const customItem = {
        id: uid('ci'),
        orderId,
        userId: user.id,
        ...custom,
        status: '待审核',
        createdAt: nowISO(),
      }
      draft.customItems.unshift(customItem)
      order.customItemId = customItem.id
    }
    draft.orders.unshift(order)
    addPoints(draft, user.id, -gift.cost, 'physical_redeem', gift.custom ? '自选商品兑换申请' : `兑换 ${gift.name}`, orderId)
    setState(draft)
    return { ok: true, order }
  }

  const reviewOrder = (orderId, approved, remark = '') => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限执行该操作' }
    const order = state.orders.find((o) => o.id === orderId)
    if (!order) return { ok: false, message: '订单不存在' }
    if (order.status !== '待审核') return { ok: false, message: '该订单已处理' }
    const draft = structuredClone(state)
    const target = draft.orders.find((o) => o.id === orderId)
    const time = nowISO()
    if (!approved) {
      target.status = '已驳回'
      target.reviewedAt = time
      target.remark = remark || '不符合兑换条件'
      const customer = draft.users.find((u) => u.id === target.userId)
      if (customer) customer.points += target.cost
      addPoints(draft, target.userId, target.cost, 'refund', '审核驳回退还积分', target.id)
      const gift = draft.gifts.find((g) => g.id === target.giftId)
      if (gift && gift.stock !== null) gift.stock += 1
      const ci = draft.customItems.find((c) => c.orderId === orderId)
      if (ci) ci.status = '已驳回'
      setState(draft)
      return { ok: true }
    }
    target.status = '已发货'
    target.reviewedAt = time
    target.remark = remark || '审核通过，已安排发货'
    const gift = draft.gifts.find((g) => g.id === target.giftId)
    const logistics = {
      id: uid('lg'),
      orderId,
      company: '顺丰速运',
      trackingNo: `SF${Date.now().toString().slice(-12)}`,
      status: '已发货',
      latest: '商家已发货，等待快递揽收',
      updatedAt: time,
      traces: [{ time, text: '订单审核通过，商家已安排发货' }],
    }
    draft.logistics.unshift(logistics)
    target.logisticsId = logistics.id
    const ci = draft.customItems.find((c) => c.orderId === orderId)
    if (ci) ci.status = '已通过'
    if (gift && gift.custom) {
      // 自选商品不占常规库存
    }
    setState(draft)
    return { ok: true }
  }

  const completeOrder = (orderId) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限执行该操作' }
    const order = state.orders.find((o) => o.id === orderId)
    if (!order || order.status !== '已发货') return { ok: false, message: '当前订单不可标记完成' }
    const draft = structuredClone(state)
    const target = draft.orders.find((o) => o.id === orderId)
    target.status = '已完成'
    target.completedAt = nowISO()
    const lg = draft.logistics.find((l) => l.id === target.logisticsId)
    if (lg) {
      lg.status = '已签收'
      lg.latest = '快件已签收，感谢使用学习打卡'
      lg.updatedAt = nowISO()
      lg.traces.unshift({ time: nowISO(), text: '快件已签收，感谢使用学习打卡' })
    }
    setState(draft)
    return { ok: true }
  }

  // ---------- addresses ----------
  const saveAddress = (payload, id) => {
    if (!user) return { ok: false, message: '请先登录' }
    if (!payload.name?.trim()) return { ok: false, message: '请填写收货人' }
    if (!/^1\d{10}$/.test(payload.phone || '')) return { ok: false, message: '请填写正确的手机号' }
    if (!payload.province?.trim() || !payload.city?.trim() || !payload.district?.trim()) {
      return { ok: false, message: '请填写完整的省市区' }
    }
    if (!payload.detail?.trim()) return { ok: false, message: '请填写详细地址' }
    const draft = structuredClone(state)
    const mine = draft.addresses.filter((a) => a.userId === user.id)
    let isDefault = payload.isDefault || mine.length === 0
    if (isDefault) {
      draft.addresses.forEach((a) => {
        if (a.userId === user.id) a.isDefault = false
      })
    }
    if (id) {
      const target = draft.addresses.find((a) => a.id === id && a.userId === user.id)
      if (!target) return { ok: false, message: '地址不存在' }
      Object.assign(target, {
        name: payload.name.trim(),
        phone: payload.phone,
        province: payload.province.trim(),
        city: payload.city.trim(),
        district: payload.district.trim(),
        detail: payload.detail.trim(),
        isDefault,
      })
    } else {
      draft.addresses.push({
        id: uid('addr'),
        userId: user.id,
        name: payload.name.trim(),
        phone: payload.phone,
        province: payload.province.trim(),
        city: payload.city.trim(),
        district: payload.district.trim(),
        detail: payload.detail.trim(),
        isDefault,
      })
    }
    setState(draft)
    return { ok: true }
  }

  const deleteAddress = (id) => {
    if (!user) return { ok: false, message: '请先登录' }
    const draft = structuredClone(state)
    const target = draft.addresses.find((a) => a.id === id && a.userId === user.id)
    if (!target) return { ok: false, message: '地址不存在' }
    draft.addresses = draft.addresses.filter((a) => a.id !== id)
    if (target.isDefault) {
      const rest = draft.addresses.filter((a) => a.userId === user.id)
      if (rest.length) rest[0].isDefault = true
    }
    setState(draft)
    return { ok: true }
  }

  const setDefaultAddress = (id) => {
    if (!user) return { ok: false, message: '请先登录' }
    const draft = structuredClone(state)
    draft.addresses.forEach((a) => {
      if (a.userId === user.id) a.isDefault = a.id === id
    })
    setState(draft)
    return { ok: true }
  }

  // ---------- admin configs ----------
  const saveReadingConfig = ({ minMinutes, points }) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限修改规则' }
    if (!isIntInRange(minMinutes, 1, 600)) return { ok: false, message: '最少时长需为 1-600 的正整数' }
    if (!isIntInRange(points, 0, 1000)) return { ok: false, message: '每次打卡积分需为 0-1000 的整数' }
    const draft = structuredClone(state)
    draft.readingConfig = {
      minMinutes: Number(minMinutes),
      points: Number(points),
      updatedAt: nowISO(),
    }
    setState(draft)
    return { ok: true }
  }

  const saveCalcConfig = ({ dailyLimit, perSubmit, pointsPerPage, neatBonus }) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限修改规则' }
    if (!isIntInRange(dailyLimit, 1, 100)) return { ok: false, message: '每日上限需为 1-100 的正整数' }
    if (!isIntInRange(perSubmit, 1, 50)) return { ok: false, message: '单次页数需为 1-50 的正整数' }
    if (Number(perSubmit) > Number(dailyLimit)) return { ok: false, message: '单次提交页数不得大于每日上限' }
    if (!isIntInRange(pointsPerPage, 0, 1000)) return { ok: false, message: '每页基础积分需为 0-1000 的整数' }
    if (!isIntInRange(neatBonus, 0, 1000)) return { ok: false, message: '字迹工整奖励需为 0-1000 的整数' }
    const draft = structuredClone(state)
    draft.calcConfig = {
      dailyLimit: Number(dailyLimit),
      perSubmit: Number(perSubmit),
      pointsPerPage: Number(pointsPerPage),
      neatBonus: Number(neatBonus),
      updatedAt: nowISO(),
    }
    setState(draft)
    return { ok: true }
  }

  const saveHomeworkConfig = (payload) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限修改规则' }
    const error = validateHomeworkForm(payload)
    if (error) return { ok: false, message: error }
    const draft = structuredClone(state)
    draft.homeworkConfig = {
      totalPages: Number(payload.totalPages),
      mode: payload.mode,
      dailyPages: payload.mode === 'daily' ? Number(payload.dailyPages) : draft.homeworkConfig.dailyPages,
      stages:
        payload.mode === 'stages'
          ? payload.stages.map((s, idx) => ({
              id: s.id || uid('hs'),
              name: s.name.trim(),
              pages: Number(s.pages),
              order: idx + 1,
            }))
          : [],
      updatedAt: nowISO(),
    }
    const affected = new Set(draft.users.map((u) => u.id))
    affected.forEach((id) => recomputeProgress(draft, id))
    setState(draft)
    return { ok: true }
  }

  const saveLadder = (form, id) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限修改规则' }
    const error = validateLadderForm(form)
    if (error) return { ok: false, message: error }
    const duplicated = state.ladders.some((l) => l.days === Number(form.days) && l.id !== id)
    if (duplicated) return { ok: false, message: '已存在相同天数的阶梯目标' }
    const draft = structuredClone(state)
    if (id) {
      const target = draft.ladders.find((l) => l.id === id)
      if (!target) return { ok: false, message: '阶梯目标不存在' }
      Object.assign(target, {
        days: Number(form.days),
        name: form.name.trim(),
        desc: (form.desc || '').trim(),
        giftId: form.giftId || null,
        updatedAt: nowISO(),
      })
    } else {
      draft.ladders.push({
        id: uid('l'),
        days: Number(form.days),
        name: form.name.trim(),
        desc: (form.desc || '').trim(),
        giftId: form.giftId || null,
        createdAt: nowISO(),
        updatedAt: nowISO(),
        status: '启用',
      })
    }
    ;[...draft.users].forEach((u) => {
      if (u.role === 'student') recomputeProgress(draft, u.id)
    })
    setState(draft)
    return { ok: true }
  }

  const deleteLadder = (id) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限修改规则' }
    const draft = structuredClone(state)
    draft.ladders = draft.ladders.filter((l) => l.id !== id)
    setState(draft)
    return { ok: true }
  }

  const saveGift = async (form, id, imageFile = null) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限管理礼品' }
    if (imageFile && !imageFile.type?.startsWith('image/')) return { ok: false, message: '请选择图片文件' }
    const error = validateGiftForm(form, { hasNewImage: !!imageFile })
    if (error) return { ok: false, message: error }
    const existing = id ? state.gifts.find((g) => g.id === id) : null
    if (id && !existing) return { ok: false, message: '礼品不存在' }

    let newMediaId = null
    if (imageFile) {
      newMediaId = uid('media')
      try {
        await putMedia(imageFile, newMediaId)
      } catch {
        return { ok: false, message: '图片写入本地存储失败，请检查存储空间后重试' }
      }
    }

    const draft = structuredClone(state)
    const target = id ? draft.gifts.find((g) => g.id === id) : null
    const previousMediaId = target?.imageMediaId || null
    const imageMediaId = newMediaId || previousMediaId
    const type = target?.type || form.type
    const unlock = form.unlock || { type: 'none' }
    const values = {
      name: form.name.trim(),
      type,
      cost: Number(form.cost),
      stock: type === 'physical' ? Number(form.stock) : null,
      budget: type === 'physical' ? Number(form.budget) : null,
      avatar: type === 'virtual' ? !!form.avatar : false,
      image: imageMediaId ? '' : (form.image || '').trim(),
      imageMediaId,
      desc: (form.desc || '').trim(),
      unlock: {
        type: unlock.type,
        ...(['streak', 'days'].includes(unlock.type) ? { value: Number(unlock.value) } : {}),
      },
      updatedAt: nowISO(),
    }
    if (target) {
      Object.assign(target, values)
    } else {
      draft.gifts.push({
        id: uid('g'),
        ...values,
        custom: false,
        isOnShelf: true,
        createdAt: nowISO(),
      })
    }
    setState(draft)
    if (
      previousMediaId &&
      newMediaId &&
      previousMediaId !== newMediaId &&
      !draft.gifts.some((g) => g.imageMediaId === previousMediaId) &&
      !draft.users.some((u) => u.avatarMediaId === previousMediaId)
    ) {
      deleteMedia(previousMediaId).catch(() => {})
    }
    return { ok: true }
  }

  const setGiftShelf = (id, isOnShelf) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限管理礼品' }
    if (typeof isOnShelf !== 'boolean') return { ok: false, message: '上下架状态不正确' }
    const draft = structuredClone(state)
    const target = draft.gifts.find((g) => g.id === id)
    if (!target) return { ok: false, message: '礼品不存在' }
    target.isOnShelf = isOnShelf
    target.updatedAt = nowISO()
    setState(draft)
    return { ok: true }
  }

  const deleteGift = (id) => {
    if (!user || user.role !== 'admin') return { ok: false, message: '无权限管理礼品' }
    const target = state.gifts.find((g) => g.id === id)
    if (!target) return { ok: false, message: '礼品不存在' }
    const references = []
    if (state.orders.some((o) => o.giftId === id)) references.push('兑换订单')
    if (state.ladders.some((l) => l.giftId === id)) references.push('打卡阶梯')
    if (state.users.some((u) => u.ownedAvatars?.includes(id))) references.push('学员虚拟权益')
    if (references.length) {
      return { ok: false, message: `该礼品已关联${references.join('、')}，无法删除，请先下架` }
    }
    const draft = structuredClone(state)
    draft.gifts = draft.gifts.filter((g) => g.id !== id)
    setState(draft)
    if (
      target.imageMediaId &&
      !draft.gifts.some((g) => g.imageMediaId === target.imageMediaId) &&
      !draft.users.some((u) => u.avatarMediaId === target.imageMediaId)
    ) {
      deleteMedia(target.imageMediaId).catch(() => {})
    }
    return { ok: true }
  }

  const resetDemo = async () => {
    try {
      localStorage.removeItem(STORAGE_KEY)
      await clearMedia()
    } catch {
      // ignore
    }
    const seeded = createSeedState()
    setState(seeded)
  }

  const today = todayKey()
  const todayReading = user ? state.readingCheckins.find((r) => r.userId === user.id && r.date === today) : null
  const todayCalc = user ? state.calcCheckins.filter((c) => c.userId === user.id && c.date === today) : []
  const calcPagesToday = todayCalc.reduce((s, c) => s + (c.pages || 1), 0)

  const value = {
    state,
    user,
    toasts,
    celebration,
    dismissToast,
    dismissCelebration,
    toast,
    loginWithAccount,
    register,
    logout,
    completeReading,
    completeCalc,
    completeExtra,
    claimExtraReward,
    saveExtraConfig,
    completeReview,
    saveReviewConfig,
    isReviewUnlocked,
    reviewTodayCount,
    reviewWeekCount,
    adjustUser,
    changeOwnPassword,
    resetUserPassword,
    isExtraUnlocked,
    extraPagesTotal,
    extraTodayRecords,
    extraClaimed,
    reviewExtraCheckin,
    redeemVirtual,
    redeemPhysical,
    reviewOrder,
    completeOrder,
    saveAddress,
    deleteAddress,
    setDefaultAddress,
    saveReadingConfig,
    saveCalcConfig,
    saveHomeworkConfig,
    saveLadder,
    deleteLadder,
    saveGift,
    setGiftShelf,
    deleteGift,
    resetDemo,
    todayReading,
    todayCalc,
    calcPagesToday,
    dateKey,
    currentWeekKey,
  }

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}

export function useApp() {
  const ctx = useContext(AppCtx)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
