export const BOARD_FONTS: Record<string, { label: string; css: string }> = {
  sans: { label: 'Manrope', css: "'Manrope', system-ui, sans-serif" },
  serif: { label: 'Serifada', css: "Georgia, 'Times New Roman', serif" },
  mono: { label: 'Monoespaçada', css: "ui-monospace, 'SFMono-Regular', Consolas, monospace" },
  rounded: { label: 'Arredondada', css: "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif" },
}

export function boardFont(key: string | null | undefined): string {
  return key && BOARD_FONTS[key] ? BOARD_FONTS[key].css : BOARD_FONTS.sans.css
}
