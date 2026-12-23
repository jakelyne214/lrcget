import { computed } from 'vue'
import { parseLyricsfile } from '@/utils/lyricsfile.js'

// Shared parsing/highlight logic for synced lyrics playback, used by both
// the bottom ticker (LyricsViewer.vue) and the docked side panel
// (LyricsSidePanel.vue) so the two layouts never drift apart.
export function useSyncedLyricsLines({ lyricsfile, progress }) {
  const parsedLyricsfile = computed(() => {
    if (!lyricsfile.value) {
      return null
    }
    return parseLyricsfile(lyricsfile.value)
  })

  const syncedLines = computed(() => parsedLyricsfile.value?.syncedLines || [])

  const progressMs = computed(() => (progress.value ?? 0) * 1000)

  const hasAnyRomaji = computed(() => syncedLines.value.some(line => Boolean(line?.romaji)))
  const hasAnyTranslation = computed(() =>
    syncedLines.value.some(line => Boolean(line?.translation))
  )

  // Check if a line is currently playing based on its own time range
  const isLinePlaying = (line, index) => {
    if (!line || !Number.isFinite(line.start_ms)) {
      return false
    }
    const lineStart = line.start_ms
    const lineEnd = Number.isFinite(line.end_ms)
      ? line.end_ms
      : (syncedLines.value[index + 1]?.start_ms ?? Infinity)
    return progressMs.value >= lineStart && progressMs.value < lineEnd
  }

  // Find the primary playing line (prioritize by start time if multiple overlap)
  const primaryPlayingLineIndex = computed(() => {
    const lines = syncedLines.value
    if (!lines || lines.length === 0) {
      return -1
    }

    const playingIndices = []
    for (let i = 0; i < lines.length; i++) {
      if (isLinePlaying(lines[i], i)) {
        playingIndices.push(i)
      }
    }

    if (playingIndices.length === 0) {
      for (let i = lines.length - 1; i >= 0; i--) {
        if (progressMs.value >= lines[i].start_ms) {
          return i
        }
      }
      return -1
    }

    return playingIndices[playingIndices.length - 1]
  })

  const getCurrentWordIndex = (line, currentTimeMs) => {
    if (!line?.words || !Array.isArray(line.words) || line.words.length === 0) {
      return -1
    }

    for (let i = 0; i < line.words.length; i++) {
      const word = line.words[i]
      const nextWord = line.words[i + 1]
      const wordStart = word.start_ms
      const wordEnd = nextWord ? nextWord.start_ms : Infinity

      if (currentTimeMs >= wordStart && currentTimeMs < wordEnd) {
        return i
      }
    }

    return -1
  }

  const hasWordSync = (lines, index) => {
    if (!lines || index === null || index < 0) {
      return false
    }
    const line = lines[index]
    return Boolean(line?.words && Array.isArray(line.words) && line.words.length > 0)
  }

  const getLineWords = (lines, index) => {
    if (!lines || index === null || index < 0) {
      return []
    }
    const line = lines[index]
    if (!line || !Array.isArray(line.words)) {
      return []
    }
    return line.words
  }

  const isWordPlaying = (lines, lineIndex, wordIndex, currentProgressMs) => {
    if (!lines || lineIndex === null || lineIndex < 0) {
      return false
    }
    const line = lines[lineIndex]
    if (!line || !Array.isArray(line.words)) {
      return false
    }
    return getCurrentWordIndex(line, currentProgressMs) === wordIndex
  }

  return {
    parsedLyricsfile,
    syncedLines,
    progressMs,
    hasAnyRomaji,
    hasAnyTranslation,
    isLinePlaying,
    primaryPlayingLineIndex,
    hasWordSync,
    getLineWords,
    isWordPlaying,
  }
}
