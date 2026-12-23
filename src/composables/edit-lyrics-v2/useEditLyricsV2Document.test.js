import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useEditLyricsV2Document } from './useEditLyricsV2Document.js'

// syncLineToCurrentProgress() doesn't touch Tauri/invoke directly (only
// saveLyrics() does, which these tests never call), so the composable can be
// exercised directly with plain refs — no mocking needed.
function setup(progressSeconds = 0) {
  const progress = ref(progressSeconds)
  return {
    progress,
    ...useEditLyricsV2Document({
      audioSource: ref(null),
      lyricsfile: ref(null),
      trackId: ref(null),
      progress,
      toast: { error: () => {} },
    }),
  }
}

describe('syncLineToCurrentProgress', () => {
  it("shifts the line's own end by the same offset as its start when re-syncing (fixing a slipped tap)", () => {
    const { syncedLines, progress, syncLineToCurrentProgress } = setup()

    // Line originally synced start=1000ms, end=2000ms (duration 1000ms).
    syncedLines.value = [{ text: 'hello', start_ms: 1000, end_ms: 2000, words: [] }]

    // User re-syncs the start to 1500ms (correcting a mis-tap) — the end
    // should move to 2500ms (same 1000ms duration), not stay at 2000ms
    // (which would now be only 500ms after the corrected start).
    progress.value = 1.5
    syncLineToCurrentProgress(0)

    expect(syncedLines.value[0].start_ms).toBe(1500)
    expect(syncedLines.value[0].end_ms).toBe(2500)
  })

  it('clamps the shifted end so it never ends up before the new start', () => {
    const { syncedLines, progress, syncLineToCurrentProgress } = setup()

    // Re-syncing far later than the old end would otherwise push end before start.
    syncedLines.value = [{ text: 'hello', start_ms: 1000, end_ms: 1200, words: [] }]

    progress.value = 5 // new start_ms = 5000, offset = +4000, naive end = 5200 (still > start, fine)
    syncLineToCurrentProgress(0)
    expect(syncedLines.value[0].end_ms).toBeGreaterThanOrEqual(syncedLines.value[0].start_ms)

    // Now push the start forward again by a huge amount while end stays small relative to it
    syncedLines.value = [{ text: 'hello', start_ms: 1000, end_ms: 1050, words: [] }]
    progress.value = 100 // new start_ms = 100000
    syncLineToCurrentProgress(0)
    expect(syncedLines.value[0].end_ms).toBeGreaterThanOrEqual(syncedLines.value[0].start_ms)
  })

  it('leaves end_ms unset if the line had no end before (unchanged existing behavior)', () => {
    const { syncedLines, progress, syncLineToCurrentProgress } = setup()

    syncedLines.value = [{ text: 'hello', start_ms: 1000, words: [] }]
    progress.value = 2
    syncLineToCurrentProgress(0)

    expect(syncedLines.value[0].start_ms).toBe(2000)
    expect(syncedLines.value[0].end_ms).toBeUndefined()
  })

  it("still auto-links the previous line's end only on first sync (unchanged existing behavior)", () => {
    const { syncedLines, progress, syncLineToCurrentProgress } = setup()

    syncedLines.value = [
      { text: 'first', start_ms: 0, words: [] },
      { text: 'second', start_ms: 1000, words: [] },
    ]

    progress.value = 1.5
    syncLineToCurrentProgress(1)
    expect(syncedLines.value[0].end_ms).toBe(1500) // previous line's end auto-set (first time)

    // Re-syncing the second line's start again must NOT move the first
    // line's end a second time — it's already been explicitly set.
    progress.value = 1.8
    syncLineToCurrentProgress(1)
    expect(syncedLines.value[0].end_ms).toBe(1500)
    expect(syncedLines.value[1].start_ms).toBe(1800)
  })

  it('shifts word boundaries by the same offset as the start (unchanged existing behavior)', () => {
    const { syncedLines, progress, syncLineToCurrentProgress } = setup()

    syncedLines.value = [
      {
        text: 'hi there',
        start_ms: 1000,
        end_ms: 2000,
        words: [
          { text: 'hi ', start_ms: 1000 },
          { text: 'there', start_ms: 1500 },
        ],
      },
    ]

    progress.value = 1.2
    syncLineToCurrentProgress(0)

    expect(syncedLines.value[0].words[0].start_ms).toBe(1200)
    expect(syncedLines.value[0].words[1].start_ms).toBe(1700)
  })
})
