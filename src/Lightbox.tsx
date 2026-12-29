import { useEffect } from 'react'
import { X } from 'lucide-react'
import { useFileUrl } from './lib/files'

export function Lightbox({ path, onClose }: { path: string | null; onClose: () => void }) {
  const src = useFileUrl(path)
  useEffect(() => {
    if (!path) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [path, onClose])

  if (!path) return null
  return (
    <div className="lightbox" onClick={onClose} role="dialog" aria-modal="true">
      <button className="icon-btn lightbox-close" onClick={onClose} aria-label="Fechar">
        <X size={20} />
      </button>
      {src && <img src={src} alt="" onClick={e => e.stopPropagation()} />}
    </div>
  )
}
