import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Crosshair, Hand, ImagePlus, ListChecks, Minus, Plus, Type, Upload, UserRound,
} from 'lucide-react'
import { TransformComponent, TransformWrapper, type ReactZoomPanPinchContentRef } from 'react-zoom-pan-pinch'
import { supabase } from './lib/supabase'
import { uploadImage } from './lib/files'
import { useRoomData } from './useRoomData'
import type { BoardSession as Session } from './access'
import { Avatar } from './Avatar'
import { BoardItem } from './BoardItem'
import { Checklist } from './Checklist'
import { Lightbox } from './Lightbox'
import { OnlinePanel } from './OnlinePanel'
import { ConfirmDialog } from './ConfirmDialog'
import { ThemeButton } from './ThemeButton'
import type { BoardItem as Item } from './types'

export function Room({ session, onEditProfile }: { session: Session; onEditProfile: () => void }) {
  const {
    items, tasks, participants, online,
    removeItem, restoreItem, patchTask, revertTask, addTaskLocal, removeTaskLocal,
  } = useRoomData(session)
  const transformRef = useRef<ReactZoomPanPinchContentRef>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const photoWithList = useRef(false)
  const panDrag = useRef<{ px: number; py: number; x: number; y: number; scale: number; id: number } | null>(null)
  const [panMode, setPanMode] = useState(false)
  const [panning, setPanning] = useState(false)
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({})
  const [lightbox, setLightbox] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Item | null>(null)
  const [dropActive, setDropActive] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [toast, setToast] = useState('')
  const [zoom, setZoom] = useState(100)

  const isEditor = true
  const isOwner = true

  const flash = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3200)
  }, [])

  const getScale = useCallback(() => transformRef.current?.state.scale ?? 1, [])
  const centerPoint = useCallback(() => {
    const ref = transformRef.current
    const rect = ref?.instance.wrapperComponent?.getBoundingClientRect()
    const p = ref?.clientToContent(
      (rect?.left ?? 0) + (rect?.width ?? window.innerWidth) / 2,
      (rect?.top ?? 0) + (rect?.height ?? window.innerHeight) / 2,
    ) ?? { x: 0, y: 0 }
    const offset = (items.length % 6) * 28
    return { x: Math.round(p.x - 130 + offset), y: Math.round(p.y - 70 + offset) }
  }, [items.length])

  const addPhoto = useCallback(async (file: File, withChecklist = false) => {
    if (!isEditor || uploading) return
    if (!file.type.startsWith('image/')) { flash('Envie um arquivo de imagem.'); return }
    setUploading(true)
    try {
      const path = await uploadImage(file, session.roomId)
      const { x, y } = centerPoint()
      const { error } = await supabase.from('items').insert({
        room_id: session.roomId, author_id: session.participantId,
        kind: 'photo', image_path: path, has_checklist: withChecklist, x, y,
      })
      if (error) throw new Error(error.message)
    } catch (e) {
      flash(e instanceof Error ? e.message : 'Falha ao enviar imagem.')
    } finally { setUploading(false) }
  }, [isEditor, uploading, session.roomId, session.participantId, centerPoint, flash])

  useEffect(() => {
    const clear = () => setDropActive(false)
    window.addEventListener('dragend', clear)
    window.addEventListener('drop', clear)
    return () => { window.removeEventListener('dragend', clear); window.removeEventListener('drop', clear) }
  }, [])

  useEffect(() => {
    if (!isEditor) return
    const onPaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.items ?? [])
        .find(i => i.kind === 'file' && i.type.startsWith('image/'))?.getAsFile()
      if (file) { e.preventDefault(); addPhoto(file) }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [isEditor, addPhoto])

  useEffect(() => {
    setPositions(prev => {
      let changed = false
      const next = { ...prev }
      for (const item of items) {
        const p = next[item.id]
        if (p && Number(item.x) === p.x && Number(item.y) === p.y) {
          delete next[item.id]; changed = true
        }
      }
      return changed ? next : prev
    })
  }, [items])

  async function addText(withChecklist = false) {
    if (!isEditor) return
    const { x, y } = centerPoint()
    const { error } = await supabase.from('items').insert({
      room_id: session.roomId, author_id: session.participantId,
      kind: 'text', body: '', has_checklist: withChecklist, x, y,
    })
    if (error) flash(error.message)
  }

  async function saveItem(item: Item, patch: {
    title?: string; body?: string; width?: number; height?: number;
    font_size?: number; font_family?: string
  }) {
    const { error } = await supabase.from('items').update(patch).eq('id', item.id)
    if (error) flash(error.message)
  }

  async function deleteItem(item: Item) {
    setConfirmDelete(null)
    removeItem(item.id)
    setPositions(p => { const next = { ...p }; delete next[item.id]; return next })
    const { error } = await supabase.from('items').delete().eq('id', item.id)
    if (error) {
      restoreItem(item)
      flash(error.message)
    }
  }

  async function moveItem(item: Item, x: number, y: number) {
    const { error } = await supabase.rpc('move_item', { p_item: item.id, p_x: x, p_y: y })
    if (error) flash(error.message)
  }

  const authorOf = (id: string) => participants.find(p => p.id === id)
  const me = authorOf(session.participantId)

  function onBoardPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    if ((e.target as HTMLElement).closest('button, input, textarea, .no-drag')) return
    if (!panMode && (e.target as HTMLElement).closest('.item-card')) return
    const t = transformRef.current
    if (!t) return
    panDrag.current = {
      px: e.clientX, py: e.clientY,
      x: t.state.positionX, y: t.state.positionY, scale: t.state.scale,
      id: e.pointerId,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    setPanning(true)
  }

  function onBoardPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = panDrag.current
    if (!d || d.id !== e.pointerId) return
    transformRef.current?.setTransform(d.x + (e.clientX - d.px), d.y + (e.clientY - d.py), d.scale, 0)
  }

  function onBoardPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (panDrag.current?.id !== e.pointerId) return
    panDrag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    setPanning(false)
  }

  return (
    <div className="room-shell">
      <div className="room-bar">
        <span className="room-title">{session.roomName}</span>
        <span className="spacer" />
        <button className="role-pill profile-pill" onClick={onEditProfile} title="Editar apelido e foto">
          <Avatar path={me?.photo_path ?? session.photoPath} color={session.color} size={22} />
          {me?.nickname ?? session.nickname}
          <UserRound size={14} />
        </button>
        <ThemeButton />
      </div>

      <div
        ref={boardRef}
        className={`board-area ${panMode ? 'is-pan-mode' : ''} ${panning ? 'is-panning' : ''}`}
        onPointerDown={onBoardPointerDown}
        onPointerMove={onBoardPointerMove}
        onPointerUp={onBoardPointerUp}
        onPointerCancel={onBoardPointerUp}
        onDragOver={e => { if (isEditor && e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDropActive(true) } }}
        onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropActive(false) }}
        onDrop={e => {
          e.preventDefault(); setDropActive(false)
          const file = Array.from(e.dataTransfer.files).find(f => f.type.startsWith('image/'))
          if (file) addPhoto(file)
        }}
      >
        <TransformWrapper
          ref={transformRef}
          initialScale={1}
          initialPositionX="center"
          initialPositionY="center"
          minScale={0.35}
          maxScale={2.5}
          limitToBounds={false}
          panning={{ allowLeftClickPan: false, excluded: panMode ? [] : ['no-pan'], velocityDisabled: true }}
          pinch={{ excluded: [] }}
          doubleClick={{ disabled: true }}
          wheel={{ step: 0.0012 }}
          onTransform={(_, state) => {
            setZoom(Math.round(state.scale * 100))
            const area = boardRef.current
            if (area) {
              area.style.backgroundSize = `${20 * state.scale}px ${20 * state.scale}px`
              area.style.backgroundPosition = `${state.positionX}px ${state.positionY}px`
            }
          }}
          onInit={ref => requestAnimationFrame(() => {
            const rect = ref.instance.wrapperComponent?.getBoundingClientRect()
            if (rect?.width) ref.setTransform(rect.width / 2, rect.height / 2, 1, 0)
          })}
        >
          <TransformComponent wrapperClass="board-viewport" contentClass="board-content"
            contentStyle={{ width: 1, height: 1 }}>
            {items.map(item => {
              const pos = positions[item.id] ?? { x: Number(item.x), y: Number(item.y) }
              const author = authorOf(item.author_id)
              const canEdit = isEditor && (item.author_id === session.participantId || isOwner)
              return (
                <BoardItem key={item.id} item={item} x={pos.x} y={pos.y}
                  author={author} myPid={session.participantId}
                  canEdit={canEdit} canDrag={isEditor && !panMode}
                  getScale={getScale}
                  onMove={(x, y) => setPositions(p => ({ ...p, [item.id]: { x, y } }))}
                  onMoveEnd={(x, y) => moveItem(item, x, y)}
                  onSave={patch => saveItem(item, patch)}
                  onDelete={() => setConfirmDelete(item)}
                  onOpenImage={setLightbox}
                  checklist={item.has_checklist ? (
                    <Checklist
                      item={item} tasks={tasks} participants={participants}
                      isEditor={isEditor} isOwner={isOwner} myPid={session.participantId}
                      roomId={session.roomId} onOpenImage={setLightbox} onError={flash}
                      onAddTask={addTaskLocal} onPatchTask={patchTask}
                      onRevertTask={revertTask} onRemoveTask={removeTaskLocal}
                    />
                  ) : undefined} />
              )
            })}
          </TransformComponent>
        </TransformWrapper>

        <div className="board-toolbar">
          <button className={`btn ${panMode ? 'btn-primary' : ''}`} onClick={() => setPanMode(v => !v)}>
            <Hand size={16} /> Mover
          </button>
          {isEditor && <>
            <button className="btn" onClick={() => addText(false)}><Type size={16} /> Texto</button>
            <button className="btn" onClick={() => addText(true)}><ListChecks size={16} /> Texto + lista</button>
            <button className="btn" onClick={() => { photoWithList.current = false; fileInput.current?.click() }} disabled={uploading}>
              {uploading ? <span className="spinner" /> : <ImagePlus size={16} />} Foto
            </button>
            <button className="btn" onClick={() => { photoWithList.current = true; fileInput.current?.click() }} disabled={uploading}>
              <ListChecks size={16} /> Foto + lista
            </button>
            <input ref={fileInput} type="file" accept="image/*" hidden
              onChange={e => { const f = e.target.files?.[0]; if (f) addPhoto(f, photoWithList.current); e.target.value = '' }} />
          </>}
        </div>

        <div className="zoom-controls">
          <button className="icon-btn" title="Afastar" onClick={() => transformRef.current?.zoomOut(0.15)}><Minus size={17} /></button>
          <span className="zoom-label">{zoom}%</span>
          <button className="icon-btn" title="Aproximar" onClick={() => transformRef.current?.zoomIn(0.15)}><Plus size={17} /></button>
          <button className="icon-btn" title="Centralizar" onClick={() => transformRef.current?.resetTransform()}><Crosshair size={17} /></button>
        </div>

        <OnlinePanel people={online} />

        {dropActive && <div className="drop-overlay"><Upload size={28} /> Solte a imagem para adicionar</div>}
        {toast && <div className="toast" role="alert">{toast}</div>}
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title="Excluir item?"
          message={confirmDelete.kind === 'photo' ? 'A foto e seu título serão removidos do mural.' : 'Este bloco de texto será removido do mural.'}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => deleteItem(confirmDelete)}
        />
      )}

      <Lightbox path={lightbox} onClose={() => setLightbox(null)} />
    </div>
  )
}
