import React, { useEffect, useRef, useState } from 'react'
import { BookOpen, Camera, CheckCircle2, ImagePlus, LockKeyhole, PenLine } from 'lucide-react'
import { useApp } from '../state/AppContext'
import { reviewFeatureMeta } from '../lib/domain'
import { Badge, EmptyState, MediaImage, PageHeader, ProgressBar, Sheet } from '../components/ui'
import { putMedia } from '../lib/media'
import { formatDateCN, formatDateTime, uid } from '../lib/utils'

export default function ReviewCheckin({ featureKey }) {
  const { state, user, completeReview, toast, isReviewUnlocked, reviewTodayCount, reviewWeekCount } = useApp()
  const meta = reviewFeatureMeta(featureKey)
  const cfg = state.reviewConfig?.[featureKey] || {}

  const [files, setFiles] = useState([])
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)
  const albumRef = useRef(null)
  const cameraRef = useRef(null)

  useEffect(
    () => () => {
      files.forEach((f) => URL.revokeObjectURL(f.url))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  if (!user || !meta) return null

  const unlocked = isReviewUnlocked(featureKey)
  const todayCount = reviewTodayCount(featureKey)
  const weekCount = reviewWeekCount(featureKey)
  const dailyLimit = cfg.dailyLimit || 0
  const weeklyLimit = cfg.weeklyLimit || 0
  const todayRemain = dailyLimit > 0 ? Math.max(0, dailyLimit - todayCount) : Infinity
  const weekRemain = weeklyLimit > 0 ? Math.max(0, weeklyLimit - weekCount) : Infinity
  const todayDone = dailyLimit > 0 && todayCount >= dailyLimit
  const weekDone = weeklyLimit > 0 && weekCount >= weeklyLimit
  const blockedMsg = weekDone
    ? `本周已用完（限 ${weeklyLimit} 次），下周一自动重置`
    : todayDone
      ? `今日已用完（限 ${dailyLimit} 次），明天再来吧`
      : null

  const allRecords = (state.reviewCheckins || [])
    .filter((r) => r.userId === user.id && r.featureKey === featureKey)
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  const addFiles = (list) => {
    const picked = Array.from(list || []).filter((f) => f.type.startsWith('image/'))
    if (!picked.length) {
      toast('请选择图片文件', 'error')
      return
    }
    const room = 9 - files.length
    if (room <= 0) {
      toast('单次最多上传 9 张图片', 'error')
      return
    }
    const next = picked.slice(0, room).map((file) => ({ id: uid('tmp'), file, url: URL.createObjectURL(file) }))
    setFiles((prev) => [...prev, ...next])
  }

  const removeFile = (id) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id)
      if (target) URL.revokeObjectURL(target.url)
      return prev.filter((f) => f.id !== id)
    })
  }

  const submit = async () => {
    if (!files.length) {
      toast('请先上传作业照片', 'error')
      return
    }
    if (todayDone || weekDone) {
      toast(blockedMsg || '当前无法提交', 'error')
      return
    }
    setSubmitting(true)
    try {
      const ids = []
      for (const f of files) {
        const id = uid('media')
        await putMedia(f.file, id)
        ids.push(id)
      }
      const res = completeReview(featureKey, { images: ids, note })
      if (!res.ok) {
        toast(res.message, 'error')
        return
      }
      setResult(res)
      files.forEach((f) => URL.revokeObjectURL(f.url))
      setFiles([])
      setNote('')
      toast(`${meta.name} 打卡成功，+${res.points} 积分`, 'success')
    } catch {
      toast('图片上传失败，请重试', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  if (!unlocked) {
    return (
      <div>
        <PageHeader title={`${meta.subjectName} · ${meta.name}`} subtitle={meta.desc} />
        <div className="extra-lock-panel card">
          <div className="extra-lock-icon">
            <LockKeyhole size={30} />
          </div>
          <h2>累计打卡 {cfg.unlockDays || meta.defaultUnlockDays} 天解锁</h2>
          <p>该复习项随累计打卡天数解锁，当前已累计打卡 {user.totalDays} 天。</p>
          <ProgressBar percent={Math.min(100, ((user.totalDays || 0) / Math.max(1, cfg.unlockDays || 1)) * 100)} tone="amber" height={8} />
          <span className="extra-lock-foot">还差 {Math.max(0, (cfg.unlockDays || 0) - (user.totalDays || 0))} 天解锁</span>
        </div>
      </div>
    )
  }

  return (
    <div className="extra-page">
      <PageHeader
        title={`${meta.subjectName} · ${meta.name}`}
        subtitle={meta.desc}
        right={<Badge tone="amber">+{cfg.points} 积分</Badge>}
      />

      <div className="extra-stats">
        <div className="extra-stat">
          <span>今日完成</span>
          <b>
            {todayCount}/{dailyLimit || '∞'}
          </b>
        </div>
        <div className="extra-stat">
          <span>本周完成</span>
          <b>
            {weekCount}/{weeklyLimit || '∞'}
          </b>
        </div>
        <div className="extra-stat">
          <span>字迹奖励</span>
          <b>{cfg.neatEnabled ? `+${cfg.neatBonus || 0}` : '关闭'}</b>
        </div>
      </div>

      <div className="uploader-card card">
        <div className="uploader-head">
          <span>作业照片</span>
          <em>{files.length} 张</em>
        </div>
        {blockedMsg ? (
          <div className="extra-done-tip">
            <CheckCircle2 size={18} /> {blockedMsg}
          </div>
        ) : (
          <>
            <div className="upload-grid">
              {files.map((f) => (
                <div key={f.id} className="upload-thumb">
                  <img src={f.url} alt="作业" />
                  <button className="thumb-remove" onClick={() => removeFile(f.id)} aria-label="移除">
                    ✕
                  </button>
                </div>
              ))}
              {files.length < 9 ? (
                <button className="upload-add" onClick={() => albumRef.current?.click()}>
                  <ImagePlus size={22} />
                  <span>添加图片</span>
                </button>
              ) : null}
            </div>
            <input ref={albumRef} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => addFiles(e.target.files)}
            />
            <div className="upload-actions">
              <button className="btn btn-ghost" onClick={() => cameraRef.current?.click()} type="button">
                <Camera size={17} /> 拍照上传
              </button>
              <button className="btn btn-ghost" onClick={() => albumRef.current?.click()} type="button">
                <ImagePlus size={17} /> 相册选择
              </button>
            </div>
          </>
        )}
        <div className="extra-neat-toggle">
          <input
            type="text"
            maxLength={30}
            placeholder="备注（选填，例如第 3 课 / 期末卷一）"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="note-input"
          />
        </div>
      </div>

      <button
        className="btn btn-primary full extra-submit"
        onClick={submit}
        disabled={submitting || !!blockedMsg || !files.length}
      >
        <PenLine size={18} /> {submitting ? '正在上传…' : `提交打卡 +${cfg.points} 积分`}
      </button>

      {allRecords.length > 0 ? (
        <div className="section-title">
          <div>
            <h2>历史记录</h2>
            <p>共 {allRecords.length} 次</p>
          </div>
        </div>
      ) : null}
      {allRecords.length === 0 ? (
        <EmptyState icon={<BookOpen size={26} />} title={`还没有${meta.name}记录`} description="完成第一次学科复习打卡后，记录会出现在这里。" />
      ) : (
        <div className="extra-record-list">
          {allRecords.slice(0, 20).map((r) => (
            <div key={r.id} className="extra-record">
              <span className="extra-record-thumb">
                {r.images?.[0] ? (
                  <MediaImage mediaId={r.images[0]} className="extra-record-img" fallback={<BookOpen size={18} />} />
                ) : (
                  <BookOpen size={18} />
                )}
              </span>
              <div className="extra-record-main">
                <b>
                  {formatDateCN(r.checkinDate)} · {r.pages} 张{r.note ? ` · ${r.note}` : ''}
                </b>
                <span>{formatDateTime(r.createdAt).split(' ')[1]}</span>
              </div>
              <em>+{r.points}</em>
            </div>
          ))}
        </div>
      )}

      <Sheet
        open={!!result}
        onClose={() => setResult(null)}
        title="学科复习打卡成功"
        subtitle="本次记录已保存"
        footer={
          <button className="btn btn-primary full" onClick={() => setResult(null)}>
            继续打卡
          </button>
        }
      >
        {result ? (
          <div className="review-result">
            <div className="review-icon passed">
              <CheckCircle2 size={32} />
            </div>
            <div className="review-points">+{result.points} 积分</div>
            <div className="review-lines">
              <div>
                <span>提交张数</span>
                <b>{result.record.pages} 张</b>
              </div>
              <div>
                <span>基础积分</span>
                <b>+{cfg.points}</b>
              </div>
              <div>
                <span>字迹奖励</span>
                <b>{result.record.neatBonus > 0 ? `+${result.record.neatBonus}` : '无'}</b>
              </div>
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  )
}
