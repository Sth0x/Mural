import { useEffect, useRef, useState } from 'react'
import { Pencil, Settings, Trash2, MessageCircle, XIcon } from 'lucide-react'
import type { BoardItem as Item, Participant } from './types'
import { hexToRgba, textOn, useFileUrl } from './lib/files'
import { BOARD_FONTS, boardFont } from './lib/fonts'
import { Avatar } from './Avatar'
import { ReplyDialog } from './ReplyDialog'

interface Props {
  item: Item
  x: number
  y: number
  author?: Participant
  myPid: string
  canEdit: boolean
  canDrag: boolean
  getScale: () => number
  onMove: (x: number, y: number) => void
  onMoveEnd: (x: number, y: number) => void
  onSave: (patch: {
    title?: string; body?: string; width?: number; height?: number;
    font_size?: number; font_family?: string
  }) => void
  onDelete: () => void
  onOpenImage: (path: string) => void
  checklist?: React.ReactNode
}

export function BoardItem({
  item, x, y, author, myPid, canEdit, canDrag, getScale,
  onMove, onMoveEnd, onSave, onDelete, onOpenImage, checklist,
}: Props) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(item.kind === 'text' ? item.body ?? '' : item.title ?? '')
  const imgUrl = useFileUrl(item.image_path)
  const cardRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ px: number; py: number; x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null)
  const resize = useRef<{ px: number; py: number; w: number; h: number } | null>(null)
  const [size, setSize] = useState({
    w: Number(item.width ?? 270),
    h: item.height == null ? null : Number(item.height),
  })
  const [gearOpen, setGearOpen] = useState(false)
  const [replyTarget, setReplyTarget] = useState<string | null>(null)
  const [replyDialogOpen, setReplyDialogOpen] = useState(false)

  useEffect(() => {
    if (!editing) setDraft(item.kind === 'text' ? item.body ?? '' : item.title ?? '')
  }, [item.body, item.title, item.kind, editing])

  useEffect(() => {
    if (!resize.current) setSize({
      w: Number(item.width ?? 270),
      h: item.height == null ? null : Number(item.height),
    })
  }, [item.width, item.height])

  function commit() {
    setEditing(false)
    const value = draft.trim().slice(0, item.kind === 'text' ? 5000 : 120)
    const current = item.kind === 'text' ? item.body ?? '' : item.title ?? ''
    if (value !== current) onSave(item.kind === 'text' ? { body: value } : { title: value })
  }

  function fontSizeDelta(delta: number) {
    const next = Math.min(48, Math.max(11, (item.font_size ?? 13) + delta))
    if (next !== (item.font_size ?? 13)) onSave({ font_size: next })
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!canDrag || e.button !== 0) return
    if ((e.target as HTMLElement).closest('button, input, textarea, a, .no-drag')) return
    e.stopPropagation()
    drag.current = { px: e.clientX, py: e.clientY, x, y, cx: x, cy: y, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d) return
    const s = getScale()
    d.cx = Math.round(d.x + (e.clientX - d.px) / s)
    d.cy = Math.round(d.y + (e.clientY - d.py) / s)
    if (Math.abs(d.cx - d.x) > 2 || Math.abs(d.cy - d.y) > 2) d.moved = true
    if (d.moved) onMove(d.cx, d.cy)
  }

  function onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d) return
    drag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    if (d.moved) onMoveEnd(d.cx, d.cy)
  }

  function resizeSizes(e: React.PointerEvent<HTMLDivElement>, r: { px: number; py: number; w: number; h: number }) {
    const s = getScale()
    return {
      w: Math.min(1000, Math.max(180, Math.round(r.w + (e.clientX - r.px) / s))),
      h: Math.min(1000, Math.max(140, Math.round(r.h + (e.clientY - r.py) / s))),
    }
  }

  function onResizeDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!canEdit || e.button !== 0) return
    e.stopPropagation()
    const h = size.h ?? cardRef.current?.offsetHeight ?? 160
    resize.current = { px: e.clientX, py: e.clientY, w: size.w, h }
    setSize({ w: size.w, h })
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onResizeMove(e: React.PointerEvent<HTMLDivElement>) {
    const r = resize.current
    if (!r) return
    e.stopPropagation()
    setSize(resizeSizes(e, r))
  }

  function onResizeUp(e: React.PointerEvent<HTMLDivElement>) {
    const r = resize.current
    if (!r) return
    e.stopPropagation()
    resize.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    const next = resizeSizes(e, r)
    if (next.w !== Number(item.width ?? 270) || next.h !== Number(item.height ?? 0)) {
      onSave({ width: next.w, height: next.h })
    }
  }

  const color = author?.color ?? '#8FB8DE'
  const style = {
    left: x, top: y,
    width: size.w,
    height: size.h ?? undefined,
    '--glow': hexToRgba(color, 0.3),
  } as React.CSSProperties

  const gearActions = (
    <div className="gear-menu">
      {item.kind === 'text' && (
        <>
          <div className="gear-row">
            <button className="gear-btn" title="Diminuir fonte"
              disabled={(item.font_size ?? 13) <= 11}
              onClick={() => { fontSizeDelta(-2); setGearOpen(false) }}>A−</button>
            <button className="gear-btn" title="Aumentar fonte"
              disabled={(item.font_size ?? 13) >= 48}
              onClick={() => { fontSizeDelta(2); setGearOpen(false) }}>A+</button>
          </div>
          <div className="gear-row">
            <label className="gear-label">Fonte</label>
            <select className="gear-select" title="Tipo de fonte" aria-label="Tipo de fonte"
              value={item.font_family ?? 'sans'}
              onChange={e => { onSave({ font_family: e.target.value }); setGearOpen(false) }}>
              {Object.entries(BOARD_FONTS).map(([key, f]) => (
                <option key={key} value={key}>{f.label}</option>
              ))}
            </select>
          </div>
        </>
      )}
      <div className="gear-divider" />
      <button className="gear-btn gear-wide" title="Editar" onClick={() => { setEditing(true); setGearOpen(false) }}>
        <Pencil size={13} /> Editar
      </button>
      <button className="gear-btn gear-wide danger" title="Excluir" onClick={() => { onDelete(); setGearOpen(false) }}>
        <Trash2 size={13} /> Excluir
      </button>
    </div>
  )

  return (
    <div
      ref={cardRef}
      className={`item-card no-pan ${item.kind === 'text' ? 'is-text' : ''} ${canDrag ? 'is-draggable' : ''} ${drag.current?.moved ? 'is-moving' : ''} ${replyTarget ? 'reply-mode' : ''}`}
      style={style}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="item-author" style={{ background: color, color: textOn(color) }}>
        {author?.photo_path && <Avatar path={author.photo_path} size={18} />}
        <span className="item-author-name">{author?.nickname ?? 'Participante'}</span>
      </div>

      {canEdit && (
        <div className="gear-wrap no-drag" onPointerDown={e => e.stopPropagation()}>
          <button className="gear-btn" title="Opções" aria-expanded={gearOpen}
            onClick={() => setGearOpen(v => !v)}>
            <Settings size={14} />
          </button>
          {gearOpen && gearActions}
        </div>
      )}

      <div className="item-content">
        {item.kind === 'photo' && (
          <div className="item-photo-wrap">
            {imgUrl && item.image_path && <img src={imgUrl} alt={item.title ?? 'Foto'} onClick={() => onOpenImage(item.image_path!)} />}
            {editing ? (
              <input className="item-title-input" value={draft} placeholder="Título da foto"
                autoFocus onChange={e => setDraft(e.target.value)} onBlur={commit}
                onKeyDown={e => e.key === 'Enter' && commit()} />
            ) : (
              <div className="item-title" data-placeholder={canEdit ? 'Adicionar título…' : undefined}
                onDoubleClick={() => canEdit && setEditing(true)}>
                {item.title ?? ''}
              </div>
            )}
          </div>
        )}

        {item.kind === 'text' && (
          editing ? (
            <textarea className="item-text-input" value={draft} placeholder="Escreva algo…"
              style={{ fontSize: item.font_size ?? 13, fontFamily: boardFont(item.font_family) }}
              autoFocus onChange={e => setDraft(e.target.value)} onBlur={commit} />
          ) : (
            <div className="item-text" data-placeholder={canEdit ? 'Clique duas vezes para escrever…' : undefined}
              style={{ fontSize: item.font_size ?? 13, fontFamily: boardFont(item.font_family) }}
              onDoubleClick={() => canEdit && setEditing(true)}>
              {item.body ?? ''}
            </div>
          )
        )}

        {checklist}
      </div>

      <div className="reply-dropdown no-drag" onClick={e => e.stopPropagation()}>
        <button className="icon-btn" title="Responder" onClick={() => {
          setReplyTarget(item.id)
          setReplyDialogOpen(true)
        }}>
          <MessageCircle size={14} />
        </button>
        {replyTarget && (
          <button className="icon-btn" title="Fechar" onClick={() => {
            setReplyTarget(null)
            setReplyDialogOpen(false)
          }}>
            <XIcon size={14} />
          </button>
        )}
      </div>

      {canEdit && (
        <div className="item-resize no-drag" title="Redimensionar"
          onPointerDown={onResizeDown} onPointerMove={onResizeMove}
          onPointerUp={onResizeUp} onPointerCancel={onResizeUp} />
      )}

      {replyDialogOpen && (
        <ReplyDialog
          itemId={item.id}
          roomId={item.room_id}
          myPid={myPid}
          onAdd={() => { setReplyTarget(null); setReplyDialogOpen(false) }}
          onClose={() => { setReplyTarget(null); setReplyDialogOpen(false) }}
        />
      )}
    </div>
  )
}
