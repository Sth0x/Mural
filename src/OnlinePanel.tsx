import type { CSSProperties } from 'react'
import { Avatar } from './Avatar'
import type { Participant } from './types'

export function OnlinePanel({ people }: { people: Participant[] }) {
  const longest = people.reduce((n, p) => Math.max(n, p.nickname.length), 0)
  const vars = {
    '--n': people.length,
    '--open-w': `${Math.min(210, Math.max(96, 46 + longest * 7.5))}px`,
  } as CSSProperties
  return (
    <div className="online-area no-drag" style={vars} title="Online agora"
      aria-label={`${people.length} online agora`}>
      {people.map((p, i) => (
        <div className="online-person" key={p.id} style={{ '--i': i } as CSSProperties}>
          <Avatar path={p.photo_path} color={p.color} size={30} label={p.nickname} />
          <span className="online-name">{p.nickname}</span>
        </div>
      ))}
    </div>
  )
}
