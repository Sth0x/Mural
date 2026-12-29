import { useEffect, useState } from 'react'
import { ArrowRight, LayoutGrid, Lock } from 'lucide-react'
import './App.css'
import { ThemeButton } from './ThemeButton'
import { getBoardSession, unlockSite, type BoardSession } from './access'
import { Profile } from './Profile'
import { Room } from './Room'

type Phase = 'loading' | 'password' | 'profile' | 'board'

export default function App() {
  const [phase, setPhase] = useState<Phase>('loading')
  const [session, setSession] = useState<BoardSession | null>(null)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getBoardSession().then(({ unlocked, session: current }) => {
      if (!active) return
      if (!unlocked) setPhase('password')
      else if (current) { setSession(current); setPhase('board') }
      else setPhase('profile')
    }).catch(err => {
      if (!active) return
      setError(err instanceof Error ? err.message : 'Não foi possível conectar.')
      setPhase('password')
    })
    return () => { active = false }
  }, [])

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !password) return
    setBusy(true); setError('')
    try {
      if (!await unlockSite(password)) {
        setError('Senha incorreta.')
        setPassword('')
        return
      }
      setPhase('profile')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.')
    } finally { setBusy(false) }
  }

  return (
    <div className="app">
      {phase === 'board' && session ? (
        <Room session={session} onEditProfile={() => setPhase('profile')} />
      ) : (
        <>
          <header className="topbar">
            <div className="brand"><LayoutGrid size={18} strokeWidth={2.2} /><span>Mural</span></div>
            <ThemeButton />
          </header>
          {phase === 'loading' && (
            <main className="start"><div className="start-head"><p className="muted">Carregando…</p></div></main>
          )}
          {phase === 'password' && (
            <main className="start">
              <div className="start-head">
                <h1>Mural privado</h1>
                <p className="muted">Digite a senha mestre para entrar.</p>
              </div>
              <form className="card start-card password-card" onSubmit={handlePassword}>
                <div className="field">
                  <label htmlFor="master-password">Senha mestre</label>
                  <div className="input-wrap">
                    <Lock size={16} className="input-icon" />
                    <input id="master-password" type="password" className="input has-icon"
                      placeholder="Sua senha" value={password} autoFocus
                      onChange={e => setPassword(e.target.value)} />
                  </div>
                </div>
                {error && <p className="error-text" role="alert">{error}</p>}
                <button className="btn btn-primary full" type="submit" disabled={!password || busy}>
                  {busy ? <span className="spinner" /> : <ArrowRight size={16} />}
                  Entrar
                </button>
              </form>
            </main>
          )}
          {phase === 'profile' && (
            <Profile
              title={session ? 'Editar perfil' : 'Quem está entrando?'}
              subtitle={session ? 'Altere seu apelido ou sua foto quando quiser.' : 'Escolha seu apelido e uma foto para aparecer no mural.'}
              initialNickname={session?.nickname ?? ''}
              initialPhotoPath={session?.photoPath ?? null}
              buttonLabel={session ? 'Salvar e voltar' : 'Entrar no mural'}
              canBack={Boolean(session)}
              onDone={s => { setSession(s); setPhase('board') }}
              onBack={() => setPhase('board')}
            />
          )}
        </>
      )}
    </div>
  )
}
