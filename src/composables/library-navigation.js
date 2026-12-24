import { ref } from 'vue'

const pendingNavigation = ref(null)
// { type: 'album' | 'artist', id: number }

export function useLibraryNavigation() {
  const navigateToAlbum = id => {
    pendingNavigation.value = { type: 'album', id }
  }

  const navigateToArtist = id => {
    pendingNavigation.value = { type: 'artist', id }
  }

  // originTrack (optional): { type: 'library'|'file', id?, file_path, duration, title,
  // artist_name, album_name } — when set, picking a result in the LRCLIB search view
  // skips the track picker and opens that exact track's editor with the found lyrics.
  const navigateToLrclibSearch = (query, originTrack = null) => {
    pendingNavigation.value = { type: 'lrclib-search', query, originTrack }
  }

  const clearNavigation = () => {
    pendingNavigation.value = null
  }

  return {
    pendingNavigation,
    navigateToAlbum,
    navigateToArtist,
    navigateToLrclibSearch,
    clearNavigation,
  }
}
