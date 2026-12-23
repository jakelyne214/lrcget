import { ref, watch } from 'vue'

// Shared, module-level (singleton) lyrics display preferences: the lyrics
// layout (bottom ticker vs. docked side panel) and the quick show/hide
// toggles for lyrics, romaji, and translation. Read by Config.vue (full
// settings), the quick toggle buttons in LibraryHeader.vue, and consumed by
// NowPlaying/LyricsViewer/LyricsSidePanel. Persisted in localStorage only —
// deliberately not sent to the backend config_data table.
const STORAGE_KEY = 'lrcget.lyricsDisplay'

const readStoredPrefs = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

const stored = readStoredPrefs()

const layout = ref(stored.layout === 'side' ? 'side' : 'ticker')
const showLyrics = ref(stored.showLyrics !== false)
const showRomaji = ref(Boolean(stored.showRomaji))
const showTranslation = ref(Boolean(stored.showTranslation))

watch([layout, showLyrics, showRomaji, showTranslation], () => {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        layout: layout.value,
        showLyrics: showLyrics.value,
        showRomaji: showRomaji.value,
        showTranslation: showTranslation.value,
      })
    )
  } catch {
    // Browser storage unavailable; preferences just won't persist across sessions.
  }
})

export function useLyricsDisplay() {
  const setLayout = value => {
    layout.value = value === 'side' ? 'side' : 'ticker'
  }

  const toggleShowLyrics = () => {
    showLyrics.value = !showLyrics.value
  }

  const toggleRomaji = () => {
    showRomaji.value = !showRomaji.value
  }

  const toggleTranslation = () => {
    showTranslation.value = !showTranslation.value
  }

  return {
    layout,
    showLyrics,
    showRomaji,
    showTranslation,
    setLayout,
    toggleShowLyrics,
    toggleRomaji,
    toggleTranslation,
  }
}
