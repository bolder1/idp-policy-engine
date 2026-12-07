import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import css from './layout-art.css?raw'
import { LayoutArt } from './layout-art'
import { ART_IDS } from './layout-art-ids'

/* The words a picture shows or says: its text and its label. */
const words = (html: string) => {
  const label = /aria-label="([^"]*)"/.exec(html)?.[1] ?? ''
  return `${label} ${html.replace(/<[^>]+>/g, ' ')}`
}
const labelOf = (html: string) => /aria-label="([^"]*)"/.exec(html)?.[1] ?? ''
const draw = (id: string, hot = false) => renderToStaticMarkup(<LayoutArt id={id} hot={hot} />)

/* ui-copy's words the console never says, and "AI" as a word of its own (so "Email" passes). */
const BANNED = [/login/i, /log in/i, /assistant/i, /gauntlet/i, /blast radius/i, /rehearse/i, /\bAI\b/]

describe('LayoutArt', () => {
  it('has a picture for each of the thirteen layouts', () => {
    expect(ART_IDS).toHaveLength(13)
    expect(new Set(ART_IDS).size).toBe(13)
  })

  it.each([...ART_IDS, 'my-own-layout'])('draws %s at rest and while hot', (id) => {
    for (const hot of [false, true]) {
      const html = draw(id, hot)
      expect(html).toContain('role="img"')
      expect(labelOf(html).length).toBeGreaterThan(0)
      expect(html).toContain('<svg')
      expect(html).toContain('width="240"')
      expect(html).toContain('height="132"')
      expect(html).not.toContain('--brand')
      for (const re of BANNED) expect(words(html)).not.toMatch(re)
    }
  })

  it('gives each layout a picture and a label of its own', () => {
    const drawn = ART_IDS.map((id) => draw(id))
    expect(new Set(drawn).size).toBe(ART_IDS.length)
    expect(new Set(drawn.map(labelOf)).size).toBe(ART_IDS.length)
  })

  it('draws every tenant layout with the one generic picture', () => {
    const own = draw('a-saved-layout')
    expect(draw('another-one')).toBe(own)
    expect(labelOf(own)).toBe('Your own layout')
    for (const id of ART_IDS) expect(draw(id)).not.toBe(own)
  })

  it('keeps to tokens: no raw colours, no orange, nothing under 12px', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    expect(css).not.toMatch(/rgba?\(/)
    expect(css).not.toContain('--brand')
    expect(css).not.toContain('--fs-xs')
    expect(css).not.toContain('--pill-fs')
    expect(css).not.toMatch(/font-size:\s*\d/)
  })

  it('keeps every rule inside the picture', () => {
    const selectors = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('}')
      .map((block) => block.split('{')[0].trim())
      .filter(Boolean)
    for (const s of selectors) for (const part of s.split(',')) expect(part.trim()).toMatch(/^(?:rect|circle|path)?\.lart(?:__[\w-]+)?(?=[\s.:]|$)/)
  })
})
