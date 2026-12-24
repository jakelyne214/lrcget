import { open } from '@tauri-apps/plugin-shell'
import { useToast } from 'vue-toastification'

// Opens an external Google search for a track's lyrics — the fallback for when
// the in-app LRCLIB search (see useLibraryNavigation's navigateToLrclibSearch)
// comes up empty.
export function useExternalLyricsSearch() {
  const toast = useToast()

  const searchOnGoogle = async (artistName, title) => {
    const query = [artistName, title, 'lyrics'].filter(Boolean).join(' ')
    const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`

    try {
      await open(url)
    } catch (error) {
      console.error(error)
      toast.error('Could not open the browser. Please try again.')
    }
  }

  return { searchOnGoogle }
}
