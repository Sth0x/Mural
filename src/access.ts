import { configured, supabase } from './lib/supabase'

export interface BoardSession {
  roomId: string
  roomName: string
  participantId: string
  nickname: string
  color: string
  photoPath: string | null
}

let authPromise: Promise<void> | null = null
export function ensureAuth(): Promise<void> {
  if (!authPromise) {
    authPromise = (async () => {
      const { data } = await supabase.auth.getSession()
      if (data.session?.user) return
      const { error } = await supabase.auth.signInAnonymously()
      if (error) throw error
    })().catch(e => { authPromise = null; throw e })
  }
  return authPromise
}

function requireConfig() {
  if (!configured) throw new Error('Configure .env.local com a URL e a chave do Supabase (ver SUPABASE.md).')
}

export async function getBoardSession(): Promise<{ unlocked: boolean; session: BoardSession | null }> {
  requireConfig()
  await ensureAuth()
  const { data, error } = await supabase.rpc('get_board_session')
  if (error) throw new Error(error.message)
  const r = Array.isArray(data) ? data[0] : data
  if (!r) return { unlocked: false, session: null }
  return {
    unlocked: Boolean(r.unlocked),
    session: r.participant_id ? {
      roomId: r.room_id, roomName: r.room_name, participantId: r.participant_id,
      nickname: r.nickname, color: r.color, photoPath: r.photo_path ?? null,
    } : null,
  }
}

export async function unlockSite(password: string): Promise<boolean> {
  requireConfig()
  await ensureAuth()
  const { data, error } = await supabase.rpc('unlock_site', { p_password: password })
  if (error) throw new Error(error.message)
  return Boolean(data)
}

export async function joinBoard(nickname: string, photoPath: string | null = null): Promise<BoardSession> {
  requireConfig()
  await ensureAuth()
  const { data, error } = await supabase.rpc('join_board', {
    p_nickname: nickname.trim(), p_photo_path: photoPath,
  })
  if (error) throw new Error(error.message)
  const r = Array.isArray(data) ? data[0] : data
  return {
    roomId: r.room_id, roomName: r.room_name, participantId: r.participant_id,
    nickname: r.nickname, color: r.color, photoPath: r.photo_path ?? null,
  }
}
