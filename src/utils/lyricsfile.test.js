import { describe, expect, it } from 'vitest'
import {
  buildMergedLyricsfileForExport,
  normalizeSyncedLine,
  parseLyricsfile,
} from './lyricsfile.js'

describe('normalizeSyncedLine romaji/translation passthrough', () => {
  it('keeps romaji and translation when present', () => {
    const line = normalizeSyncedLine({
      text: '君の名は希望',
      start_ms: 1000,
      end_ms: 2000,
      romaji: 'Kimi no na wa kibou',
      translation: 'Your name is hope',
    })

    expect(line.romaji).toBe('Kimi no na wa kibou')
    expect(line.translation).toBe('Your name is hope')
  })

  it('omits romaji/translation fields when blank or absent', () => {
    const line = normalizeSyncedLine({ text: 'hello', start_ms: 1000, romaji: '  ' })

    expect(line).not.toHaveProperty('romaji')
    expect(line).not.toHaveProperty('translation')
  })

  it('round-trips romaji/translation through a full lyricsfile parse', () => {
    const yaml = `
version: '1.0'
metadata:
  title: Test
  artist: Test Artist
  instrumental: false
lines:
  - text: hello
    start_ms: 1000
    end_ms: 2000
    romaji: horo
    translation: hola
plain: |
  hello
`
    const parsed = parseLyricsfile(yaml)
    expect(parsed.syncedLines[0].romaji).toBe('horo')
    expect(parsed.syncedLines[0].translation).toBe('hola')
  })
})

describe('buildMergedLyricsfileForExport', () => {
  const track = { title: 'Song', artist_name: 'Artist', album_name: 'Album', duration: 10 }

  it('interleaves romaji and translation as same-timestamp extra lines', () => {
    const syncedLines = [
      { text: 'line one', start_ms: 1000, end_ms: 2000, romaji: 'rajA', translation: 'traA' },
      { text: 'line two', start_ms: 2000, end_ms: 3000 },
    ]

    const content = buildMergedLyricsfileForExport({
      track,
      syncedLines,
      includeRomaji: true,
      includeTranslation: true,
    })

    const parsed = parseLyricsfile(content)
    expect(parsed.syncedLines.map(line => line.text)).toEqual([
      'line one',
      'rajA',
      'traA',
      'line two',
    ])
    // All three entries for the first line share the same start timestamp.
    expect(parsed.syncedLines[0].start_ms).toBe(1000)
    expect(parsed.syncedLines[1].start_ms).toBe(1000)
    expect(parsed.syncedLines[2].start_ms).toBe(1000)
  })

  it('only merges the layer(s) that were requested', () => {
    const syncedLines = [
      { text: 'line one', start_ms: 1000, end_ms: 2000, romaji: 'rajA', translation: 'traA' },
    ]

    const romajiOnly = parseLyricsfile(
      buildMergedLyricsfileForExport({
        track,
        syncedLines,
        includeRomaji: true,
        includeTranslation: false,
      })
    )
    expect(romajiOnly.syncedLines.map(line => line.text)).toEqual(['line one', 'rajA'])

    const neither = parseLyricsfile(
      buildMergedLyricsfileForExport({
        track,
        syncedLines,
        includeRomaji: false,
        includeTranslation: false,
      })
    )
    expect(neither.syncedLines.map(line => line.text)).toEqual(['line one'])
  })

  it('skips lines without a finite start_ms', () => {
    const syncedLines = [{ text: 'no timing' }]

    const content = buildMergedLyricsfileForExport({ track, syncedLines })
    const parsed = parseLyricsfile(content)
    expect(parsed.syncedLines).toEqual([])
  })
})
