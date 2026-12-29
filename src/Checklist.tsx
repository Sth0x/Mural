import { useRef, useState } from 'react'
import { Check, ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { supabase } from './lib/supabase'
import { hexToRgba, uploadImage, useFileUrl } from './lib/files'
import { Avatar } from './Avatar'
import type { BoardItem, ChecklistTask, Participant } from './types'

interface Props {
  item: BoardItem
  tasks: ChecklistTask[]
  participants: Participant[]
  isEditor: boolean
  isOwner: boolean
  myPid: string
  roomId: string
  onOpenImage: (path: string) => void
  onError: (msg: string) => void
  onAddTask: (task: ChecklistTask) => void
  onPatchTask: (id: string, patch: Partial<ChecklistTask>) => void
  onRevertTask: (task: ChecklistTask) => void
  onRemoveTask: (id: string) => void
}

function ProofThumb({ path, onOpen }: { path: string; onOpen: (path: string) => void }) {
  const url = useFileUrl(path)
  return url ? (
    <button className="task-proof-thumb no-drag" title="Ver comprovante" onClick={() => onOpen(path)}>
      <img src={url} alt="Comprovante" />
    </button>
  ) : null
}

export function Checklist({
  item, tasks, participants, isEditor, isOwner, myPid, roomId,
  onOpenImage, onError, onAddTask, onPatchTask, onRevertTask, onRemoveTask,
}: Props) {
  const [adding, setAdding] = useState(false)
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const proofInput = useRef<HTMLInputElement>(null)
  const proofTarget = useRef<string | null>(null)
  const submitting = useRef(false)

  const mine = tasks.filter(t => t.item_id === item.id)
  const done = mine.filter(t => t.done_by).length
  const canDeleteTask = isEditor && (item.author_id === myPid || isOwner)
  const participantOf = (id: string | null) => participants.find(p => p.id === id)

  async function addTask() {
    if (submitting.current) return
    const text = label.trim()
    setAdding(false)
    setLabel('')
    if (!text || !isEditor) return
    submitting.current = true
    try {
      const pos = mine.reduce((m, t) => Math.max(m, t.position), -1) + 1
      const { data, error } = await supabase.from('checklist_tasks').insert({
        item_id: item.id, room_id: roomId, label: text.slice(0, 160), position: pos,
      }).select().single()
      if (error) { onError(error.message); return }
      if (data) onAddTask(data as ChecklistTask)
    } finally { submitting.current = false }
  }

  async function toggle(task: ChecklistTask) {
    if (!isEditor) return
    if (task.done_by && task.done_by !== myPid && !isOwner) return
    const prev = task
    const patch = task.done_by
      ? { done_by: null, done_at: null, proof_path: null }
      : { done_by: myPid, done_at: new Date().toISOString() }
    onPatchTask(task.id, patch)
    const { error } = await supabase.from('checklist_tasks').update(patch).eq('id', task.id)
    if (error) { onRevertTask(prev); onError(error.message) }
  }

  async function attachProof(file: File, task: ChecklistTask) {
    if (!isEditor || !file.type.startsWith('image/')) return
    setBusy(task.id)
    try {
      const path = await uploadImage(file, roomId)
      const { error } = await supabase.from('checklist_tasks').update({ proof_path: path }).eq('id', task.id)
      if (error) throw new Error(error.message)
      onPatchTask(task.id, { proof_path: path })
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Falha ao enviar comprovante.')
    } finally { setBusy(null) }
  }

  async function deleteTask(task: ChecklistTask) {
    if (!canDeleteTask) return
    onRemoveTask(task.id)
    const { error } = await supabase.from('checklist_tasks').delete().eq('id', task.id)
    if (error) { onAddTask(task); onError(error.message) }
  }

  return (
    <div className="checklist no-drag">
      <div className="checklist-head">
        <span className="checklist-title">Checklist</span>
        {mine.length > 0 && <span className="checklist-count">{done}/{mine.length}</span>}
        {isEditor && (
          <button className="icon-btn checklist-add" title="Adicionar tarefa" onClick={() => setAdding(v => !v)}>
            {adding ? <X size={14} /> : <Plus size={14} />}
          </button>
        )}
      </div>

      {adding && (
        <div className="checklist-new">
          <input className="input" value={label} placeholder="O que precisa ser feito?" autoFocus
            onChange={e => setLabel(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') addTask(); if (e.key === 'Escape') { setAdding(false); setLabel('') } }}
            onBlur={addTask} />
        </div>
      )}

      {mine.length > 0 && (
        <div className="task-list">
          {mine.map(task => {
            const by = participantOf(task.done_by)
            const color = by?.color ?? '#8FB8DE'
            const canUncheck = Boolean(task.done_by && (task.done_by === myPid || isOwner))
            const checked = Boolean(task.done_by)
            return (
              <div className={`task-row ${checked ? 'is-done' : ''}`} key={task.id}
                style={checked ? { background: hexToRgba(color, 0.12) } : undefined}
                onDragOver={e => { if (checked && e.dataTransfer.types.includes('Files')) e.preventDefault() }}
                onDrop={e => {
                  if (!checked) return
                  e.preventDefault(); e.stopPropagation()
                  const f = Array.from(e.dataTransfer.files).find(f => f.type.startsWith('image/'))
                  if (f) attachProof(f, task)
                }}>
                <button
                  className="task-check"
                  style={checked ? { background: color, borderColor: color, color: '#fff' } : undefined}
                  disabled={!isEditor || Boolean(task.done_by && !canUncheck)}
                  title={task.done_by && !canUncheck ? 'Só quem marcou ou o dono pode desmarcar' : checked ? 'Desmarcar' : 'Marcar'}
                  onClick={() => toggle(task)}
                >
                  {checked && <Check size={12} strokeWidth={3} />}
                </button>
                <span className="task-label">{task.label}</span>
                {checked && (
                  <span className="task-by" style={{ color }}>
                    {by?.photo_path
                      ? <Avatar path={by.photo_path} size={14} />
                      : <i className="task-dot" style={{ background: color }} />}
                    {by?.nickname ?? 'Participante'}
                  </span>
                )}
                {checked && isEditor && (
                  busy === task.id
                    ? <span className="spinner task-busy" />
                    : task.proof_path
                      ? <ProofThumb path={task.proof_path} onOpen={onOpenImage} />
                      : <button className="icon-btn task-icon" title="Adicionar foto comprovante"
                          onClick={() => { proofTarget.current = task.id; proofInput.current?.click() }}>
                          <ImagePlus size={13} />
                        </button>
                )}
                {canDeleteTask && (
                  <button className="icon-btn task-icon task-del" title="Excluir tarefa" onClick={() => deleteTask(task)}>
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      <input ref={proofInput} type="file" accept="image/*" hidden
        onChange={e => {
          const f = e.target.files?.[0]
          const id = proofTarget.current
          const task = mine.find(t => t.id === id)
          if (f && task) attachProof(f, task)
          proofTarget.current = null
          e.target.value = ''
        }} />
    </div>
  )
}
