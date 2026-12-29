import { useSyncExternalStore } from 'react'

export type ThemeMode =
  | 'light' | 'dark'
  | 'rose' | 'purple' | 'green' | 'yellow'
  | 'rose-dark' | 'purple-dark' | 'green-dark' | 'yellow-dark'

type Vars = {
  bg: string; surface: string; surface2: string; text: string; muted: string;
  border: string; hover: string; grid: string; danger: string; shadow: string;
  accent: string; accentText: string
}

const KEY = 'mural:theme'
const MODES: ThemeMode[] = [
  'light', 'dark', 'rose', 'purple', 'green', 'yellow',
  'rose-dark', 'purple-dark', 'green-dark', 'yellow-dark',
]

const SHADOW_LIGHT = '0 1px 2px rgba(31,45,61,.05), 0 8px 24px rgba(31,45,61,.04)'
const SHADOW_DARK = '0 1px 2px rgba(0,0,0,.2), 0 10px 28px rgba(0,0,0,.18)'

const presets: Record<ThemeMode, Vars> = {
  light: {
    bg: '#F3F7FB', surface: '#FFFFFF', surface2: '#EAF1F8', text: '#1F2D3D', muted: '#63778C',
    border: '#DCE6F0', hover: '#F7FAFD', grid: '#D3E0EC', danger: '#C85D5D',
    shadow: SHADOW_LIGHT, accent: '#8FB8DE', accentText: '#1F2D3D',
  },
  dark: {
    bg: '#121A24', surface: '#1B2634', surface2: '#233044', text: '#E6EEF6', muted: '#93A6BA',
    border: '#2B3A4D', hover: '#223044', grid: '#263548', danger: '#E07A7A',
    shadow: SHADOW_DARK, accent: '#9CC3E8', accentText: '#121A24',
  },
  rose: {
    bg: '#FBF3F6', surface: '#FFFFFF', surface2: '#F7EAEF', text: '#2D1F28', muted: '#8C6A7A',
    border: '#ECD7E1', hover: '#FDF8FA', grid: '#EBD6E0', danger: '#D45F72',
    shadow: '0 1px 2px rgba(45,31,40,.05), 0 8px 24px rgba(45,31,40,.04)', accent: '#D98AAA', accentText: '#2D1F28',
  },
  purple: {
    bg: '#F6F4FB', surface: '#FFFFFF', surface2: '#EFEBF8', text: '#241F2D', muted: '#756A8C',
    border: '#E0D9EE', hover: '#FAF8FD', grid: '#DDD5EC', danger: '#D45F72',
    shadow: '0 1px 2px rgba(36,31,45,.05), 0 8px 24px rgba(36,31,45,.04)', accent: '#A996D8', accentText: '#241F2D',
  },
  green: {
    bg: '#F2F8F5', surface: '#FFFFFF', surface2: '#E8F2EC', text: '#1F2D26', muted: '#68857A',
    border: '#D5E6DD', hover: '#F7FBF9', grid: '#D1E5D9', danger: '#D45F72',
    shadow: '0 1px 2px rgba(31,45,38,.05), 0 8px 24px rgba(31,45,38,.04)', accent: '#86C2A3', accentText: '#1F2D26',
  },
  yellow: {
    bg: '#FBF8EF', surface: '#FFFFFF', surface2: '#F6F0DC', text: '#2D2A1F', muted: '#8A8268',
    border: '#EBE2C8', hover: '#FDFBF5', grid: '#E8DDBE', danger: '#D45F72',
    shadow: '0 1px 2px rgba(45,42,31,.05), 0 8px 24px rgba(45,42,31,.04)', accent: '#E2C86A', accentText: '#2D2A1F',
  },
  'rose-dark': {
    bg: '#1C1419', surface: '#251B22', surface2: '#31232C', text: '#F5E8EE', muted: '#B79AA9',
    border: '#3C2B36', hover: '#2D2129', grid: '#33242E', danger: '#E07A8C',
    shadow: SHADOW_DARK, accent: '#D98AAA', accentText: '#1C1419',
  },
  'purple-dark': {
    bg: '#171520', surface: '#211E2D', surface2: '#2B273B', text: '#ECE9F6', muted: '#A69EBC',
    border: '#342F47', hover: '#282438', grid: '#2F2A42', danger: '#E07A7A',
    shadow: SHADOW_DARK, accent: '#A996D8', accentText: '#171520',
  },
  'green-dark': {
    bg: '#131C18', surface: '#1B2722', surface2: '#23332B', text: '#E7F2EC', muted: '#97B3A5',
    border: '#2C4036', hover: '#22302A', grid: '#293B32', danger: '#E07A7A',
    shadow: SHADOW_DARK, accent: '#86C2A3', accentText: '#131C18',
  },
  'yellow-dark': {
    bg: '#1B1913', surface: '#26231B', surface2: '#322E22', text: '#F4F0E4', muted: '#B8AE91',
    border: '#3D382A', hover: '#2E2A20', grid: '#373225', danger: '#E07A7A',
    shadow: SHADOW_DARK, accent: '#E2C86A', accentText: '#1B1913',
  },
}

function apply(v: Vars, dark: boolean) {
  const root = document.documentElement
  root.dataset.theme = dark ? 'dark' : 'light'
  root.style.colorScheme = dark ? 'dark' : 'light'
  const s = root.style
  s.setProperty('--bg', v.bg)
  s.setProperty('--surface', v.surface)
  s.setProperty('--surface-2', v.surface2)
  s.setProperty('--text', v.text)
  s.setProperty('--muted', v.muted)
  s.setProperty('--border', v.border)
  s.setProperty('--hover', v.hover)
  s.setProperty('--grid', v.grid)
  s.setProperty('--danger', v.danger)
  s.setProperty('--shadow', v.shadow)
  s.setProperty('--accent', v.accent)
  s.setProperty('--accent-text', v.accentText)
}

let state: ThemeMode = (() => {
  const m = localStorage.getItem(KEY) as ThemeMode | null
  return m && MODES.includes(m) ? m : 'light'
})()
const listeners = new Set<() => void>()

function render() {
  apply(presets[state], state === 'dark' || state.endsWith('-dark'))
  localStorage.setItem(KEY, state)
  listeners.forEach(fn => fn())
}
render()

export function setThemeMode(mode: ThemeMode) {
  state = mode
  render()
}
function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } }
function getSnapshot() { return state }

export function useTheme() {
  return useSyncExternalStore(subscribe, getSnapshot)
}
