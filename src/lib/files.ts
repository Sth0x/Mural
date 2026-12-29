import { useEffect, useState } from 'react'
import imageCompression from 'browser-image-compression'
import { supabase } from './supabase'

const BUCKET = 'mural-files'
const cache = new Map<string, { url: string; exp: number }>()

export async function uploadImage(file: File, roomId: string): Promise<string> {
  const compressed = await imageCompression(file, {
    maxSizeMB: 0.9,
    maxWidthOrHeight: 1600,
    initialQuality: 0.8,
    fileType: 'image/webp',
    useWebWorker: false,
  })
  const path = `${roomId}/${crypto.randomUUID()}.webp`
  const { error } = await supabase.storage.from(BUCKET).upload(path, compressed, {
    contentType: 'image/webp', cacheControl: '3600',
  })
  if (error) throw new Error(error.message)
  return path
}

export async function fileUrl(path: string): Promise<string> {
  const hit = cache.get(path)
  if (hit && hit.exp > Date.now()) return hit.url
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
  if (error || !data) throw new Error(error?.message ?? 'Imagem indisponível')
  cache.set(path, { url: data.signedUrl, exp: Date.now() + 45 * 60_000 })
  return data.signedUrl
}

export function useFileUrl(path: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!path) { setUrl(null); return }
    let active = true
    fileUrl(path).then(u => active && setUrl(u)).catch(() => active && setUrl(null))
    return () => { active = false }
  }, [path])
  return url
}

export function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

export function textOn(hex: string): string {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  return (0.299 * r + 0.587 * g + 0.114 * b) > 155 ? '#1F2D3D' : '#FFFFFF'
}
