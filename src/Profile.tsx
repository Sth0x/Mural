import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Camera, Trash2, User } from 'lucide-react'
import { joinBoard, type BoardSession } from './access'
import { uploadImage, useFileUrl } from './lib/files'

interface Props {
  title: string
  subtitle: string
  initialNickname: string
  initialPhotoPath: string | null
  buttonLabel: string
  canBack?: boolean
  onDone: (session: BoardSession) => void
  onBack?: () => void
}

export function Profile({
  title, subtitle, initialNickname, initialPhotoPath, buttonLabel,
  canBack, onDone, onBack,
}: Props) {
  const [nickname, setNickname] = useState(initialNickname)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const storedUrl = useFileUrl(removePhoto || file ? null : initialPhotoPath)

  useEffect(() => {
    if (!file) { setPreview(null); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !nickname.trim()) return
    setBusy(true); setError('')
    try {
      let session = await joinBoard(nickname, removePhoto ? '' : initialPhotoPath)
      if (file && !file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem.')
      if (file) {
        const path = await uploadImage(file, session.roomId)
        session = await joinBoard(nickname, path)
      }
      onDone(session)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar seu perfil.')
    } finally { setBusy(false) }
  }

  const avatar = preview || storedUrl

  return (
    <div className="start">
      <div className="start-head">
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
      </div>
      <form className="card start-card profile-card" onSubmit={submit}>
        <div className="profile-avatar-row">
          <div className="avatar-picker">
            {avatar ? <img src={avatar} alt="Sua foto" /> : <User size={26} />}
          </div>
          <div className="profile-avatar-actions">
            <button className="btn" type="button" onClick={() => input.current?.click()}>
              <Camera size={16} /> {avatar ? 'Trocar foto' : 'Escolher foto'}
            </button>
            {Boolean(initialPhotoPath || file) && (
              <button className="btn" type="button" onClick={() => {
                setFile(null); setRemovePhoto(true)
              }}>
                <Trash2 size={15} /> Remover
              </button>
            )}
            <input ref={input} type="file" accept="image/*" hidden onChange={e => {
              const f = e.target.files?.[0] ?? null
              setFile(f); setRemovePhoto(false)
              e.target.value = ''
            }} />
          </div>
        </div>

        <div className="field">
          <label htmlFor="nickname">Seu apelido</label>
          <input id="nickname" className="input" placeholder="Como aparece no mural"
            value={nickname} maxLength={28} onChange={e => setNickname(e.target.value)} autoFocus />
        </div>

        {error && <p className="error-text" role="alert">{error}</p>}

        <div className="profile-actions">
          {canBack && <button className="btn" type="button" onClick={onBack}><ArrowLeft size={15} /> Voltar</button>}
          <button className="btn btn-primary" type="submit" disabled={!nickname.trim() || busy}>
            {busy ? <span className="spinner" /> : <ArrowRight size={16} />}
            {buttonLabel}
          </button>
        </div>
      </form>
    </div>
  )
}
