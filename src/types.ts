export interface Participant {
  id: string
  user_id: string
  nickname: string
  color: string
  photo_path: string | null
}

export interface BoardItem {
  id: string
  room_id: string
  author_id: string
  kind: 'photo' | 'text'
  title: string | null
  body: string | null
  image_path: string | null
  has_checklist: boolean
  font_size: number
  font_family: string
  width: number
  height: number | null
  x: number
  y: number
}

export interface ChecklistTask {
  id: string
  item_id: string
  room_id: string
  label: string
  done_by: string | null
  done_at: string | null
  proof_path: string | null
  position: number
  created_at: string
}

export interface Reply {
  id: string
  item_id: string
  room_id: string
  author_id: string
  body: string | null
  image_path: string | null
  created_at: string
}
