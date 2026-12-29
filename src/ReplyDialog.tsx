import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from './lib/supabase'

interface Props {
  itemId: string
  roomId: string
  myPid: string
  onAdd: (body: string) => void
  onEdit?: (replyId: string, body: string) => void
  onDelete?: (replyId: string) => void
  onClose: () => void
  initialBody?: string
}

export function ReplyDialog({ itemId, roomId, myPid, onAdd, onEdit, onDelete, onClose, initialBody }: Props) {
  const [body, setBody] = useState(initialBody ?? '')
  const [replyId, setReplyId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])

  async function addReply() {
    if (submitting) return
    if (!body.trim()) return
    setSubmitting(true); setError('')
    try {
      const { error, data } = await supabase.from('replies').insert({
        item_id: itemId, room_id: roomId, author_id: myPid, body: body.trim(),
      }).select().single()
      if (error) throw new Error(error.message)
      if (data) onAdd(data.body)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar a resposta.')
    } finally { setSubmitting(false); setBody('') }
  }

  async function editReply() {
    if (!replyId || submitting) return
    setSubmitting(true); setError('')
    try {
      const { error } = await supabase.from('replies').update({ body: body.trim() }).eq('id', replyId)
      if (error) throw new Error(error.message)
      if (onEdit) onEdit(replyId, body.trim())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar a resposta.')
    } finally { setSubmitting(false) }
  }

  async function deleteReply() {
    if (!replyId) return
    const { error } = await supabase.from('replies').delete().eq('id', replyId)
    if (error) // ignore
    if (onDelete) onDelete(replyId)
    setReplyId(null)
    onClose()
  }

  return createPortal(
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Resposta">
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        <h3 className="modal-title">Nova resposta</h3>
        <p className="modal-message">Escreva sua resposta (máx. 300 caracteres)</p>
        <div className="modal-fields">
          <textarea
            className="input"
            placeholder="Sua resposta…"
            rows={3}
            value={body}
            onChange={e => setBody(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addReply() } }}
            maxLength={300}
          />
        </div>
        {error && <p className="error-text" role="alert">{error}</p>}
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Cancelar</button>
          <button className={`btn ${submitting ? 'disabled' : ''}`} onClick={submitting ? undefined : addReply} autoFocus>
            {submitting ? 'Enviando…' : 'Enviar'}
          </button>
          {replyId && (
            <>
              <button className="btn btn-danger" onClick={editReply}>Salvar alterações</button>
              <button className="btn btn-danger" onClick={deleteReply}>Excluir</button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
