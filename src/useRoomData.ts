import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import type { BoardSession } from './access'
import type { BoardItem, ChecklistTask, Participant } from './types'

export function useRoomData(session: BoardSession) {
  const roomId = session.roomId
  const [items, setItems] = useState<BoardItem[]>([])
  const [tasks, setTasks] = useState<ChecklistTask[]>([])
  const [participants, setParticipants] = useState<Participant[]>([])
  const [onlineIds, setOnlineIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const [i, t, p] = await Promise.all([
      supabase.from('items').select('*').eq('room_id', roomId).order('created_at'),
      supabase.from('checklist_tasks').select('*').eq('room_id', roomId).order('position').order('created_at'),
      supabase.from('participants').select('*').eq('room_id', roomId),
    ])
    if (i.data) setItems(i.data as BoardItem[])
    if (t.data) setTasks(t.data as ChecklistTask[])
    if (p.data) setParticipants(p.data as Participant[])
    setLoading(false)
  }, [roomId])

  useEffect(() => {
    refresh()
    const channel = supabase.channel(`room:${roomId}`, {
      config: { private: false, presence: { key: session.participantId } },
    })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter: `room_id=eq.${roomId}` }, payload => {
        if (payload.eventType === 'DELETE') {
          const old = payload.old as { id: string }
          setItems(prev => prev.filter(x => x.id !== old.id))
        } else {
          const row = payload.new as BoardItem
          setItems(prev => prev.some(x => x.id === row.id)
            ? prev.map(x => x.id === row.id ? row : x)
            : [...prev, row])
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'checklist_tasks', filter: `room_id=eq.${roomId}` }, payload => {
        if (payload.eventType === 'DELETE') {
          const old = payload.old as { id: string }
          setTasks(prev => prev.filter(x => x.id !== old.id))
        } else {
          const row = payload.new as ChecklistTask
          setTasks(prev => prev.some(x => x.id === row.id)
            ? prev.map(x => x.id === row.id ? row : x)
            : [...prev, row])
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'participants', filter: `room_id=eq.${roomId}` }, () => {
        supabase.from('participants').select('*').eq('room_id', roomId)
          .then(({ data }) => data && setParticipants(data as Participant[]))
      })
      .on('presence', { event: 'sync' }, () => {
        const ids = new Set<string>()
        for (const entries of Object.values(channel.presenceState<{ participantId?: string }>())) {
          for (const entry of entries) if (entry.participantId) ids.add(entry.participantId)
        }
        setOnlineIds([...ids])
      })
      .subscribe(status => {
        if (status === 'SUBSCRIBED') channel.track({ participantId: session.participantId })
      })
    return () => { supabase.removeChannel(channel) }
  }, [roomId, session.participantId, refresh])

  const online = useMemo<Participant[]>(() => onlineIds.map(id => {
    const found = participants.find(p => p.id === id)
    if (found) return found
    if (id === session.participantId) return {
      id, user_id: '', nickname: session.nickname, color: session.color,
      photo_path: session.photoPath,
    }
    return null
  }).filter((p): p is Participant => p !== null), [onlineIds, participants, session])

  const removeItem = useCallback((id: string) => {
    setItems(prev => prev.filter(x => x.id !== id))
  }, [])

  const restoreItem = useCallback((item: BoardItem) => {
    setItems(prev => prev.some(x => x.id === item.id) ? prev : [...prev, item])
  }, [])

  const patchTask = useCallback((id: string, patch: Partial<ChecklistTask>) => {
    setTasks(prev => prev.map(x => x.id === id ? { ...x, ...patch } : x))
  }, [])

  const revertTask = useCallback((task: ChecklistTask) => {
    setTasks(prev => prev.map(x => x.id === task.id ? task : x))
  }, [])

  const addTaskLocal = useCallback((task: ChecklistTask) => {
    setTasks(prev => prev.some(x => x.id === task.id) ? prev : [...prev, task])
  }, [])

  const removeTaskLocal = useCallback((id: string) => {
    setTasks(prev => prev.filter(x => x.id !== id))
  }, [])

  return {
    items, tasks, participants, online, loading,
    removeItem, restoreItem, patchTask, revertTask, addTaskLocal, removeTaskLocal,
  }
}
