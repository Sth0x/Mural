import { useFileUrl } from './lib/files'

export function Avatar({ path, color, size = 20, label }: {
  path: string | null | undefined; color?: string; size?: number; label?: string
}) {
  const url = useFileUrl(path)
  if (!url) {
    if (!color) return null
    if (!label) return <i className="color-dot" style={{ background: color, width: size, height: size }} />
    return <span className="avatar-initial" style={{
      background: color, width: size, height: size, fontSize: Math.round(size * .45),
    }}>{label.trim().slice(0, 1).toUpperCase()}</span>
  }
  return <img className="avatar-img" src={url} alt="" style={{ width: size, height: size }} />
}
