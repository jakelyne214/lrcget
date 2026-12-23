import { invoke } from '@tauri-apps/api/core'
import { ref } from 'vue'
import { buildMergedLyricsfileForExport } from '@/utils/lyricsfile.js'

export function useEditLyricsV2Export({
  audioSource,
  saveLyrics,
  serializedLyricsfile,
  syncedLines,
  toast,
}) {
  const isExporting = ref(false)

  const runExport = async (trackId, formats, lyricsfileContent) => {
    const results = await invoke('export_lyrics', {
      trackId,
      formats,
      lyricsfile: lyricsfileContent,
    })

    return results
  }

  const exportLyrics = async ({
    plainText,
    syncedLrc,
    embedIntoTrack,
    includeRomaji = false,
    includeTranslation = false,
  }) => {
    const otherFormats = []
    if (plainText) {
      otherFormats.push('txt')
    }
    if (embedIntoTrack) {
      otherFormats.push('embedded')
    }

    // The romaji/translation merge (same-timestamp extra LRC lines) only
    // makes sense for the synced .lrc sidecar — txt/embedded keep the plain
    // original line, exported with the canonical lyricsfile content.
    const mergeLrc = syncedLrc && (includeRomaji || includeTranslation)
    const lrcFormats = syncedLrc && !mergeLrc ? ['lrc'] : []

    if (otherFormats.length === 0 && lrcFormats.length === 0 && !mergeLrc) {
      toast.error('Select at least one export format.')
      return false
    }

    const didSave = await saveLyrics()
    if (!didSave) {
      return false
    }

    isExporting.value = true

    try {
      // Only library tracks can use embedIntoTrack
      const isLibraryTrack = audioSource.value?.type === 'library'
      const trackId = isLibraryTrack ? audioSource.value.id : null

      const results = []

      if (otherFormats.length > 0 || lrcFormats.length > 0) {
        results.push(
          ...(await runExport(
            trackId,
            [...otherFormats, ...lrcFormats],
            serializedLyricsfile.value
          ))
        )
      }

      if (mergeLrc) {
        const mergedContent = buildMergedLyricsfileForExport({
          track: audioSource.value,
          syncedLines: syncedLines.value,
          includeRomaji,
          includeTranslation,
        })
        results.push(...(await runExport(trackId, ['lrc'], mergedContent)))
      }

      const succeeded = results.filter(result => result.status.type === 'success')
      const failed = results.filter(result => result.status.type !== 'success')

      if (succeeded.length > 0 && failed.length === 0) {
        toast.success(
          succeeded.length === 1
            ? `Exported to ${succeeded[0].format} successfully.`
            : `Exported ${succeeded.length} lyrics targets successfully.`
        )
        return true
      }

      if (succeeded.length > 0) {
        toast.warning(`Export completed with partial failures.`)
        return true
      }

      toast.error(failed.map(result => result.status.message || 'Unknown error').join('; '))
      return false
    } catch (error) {
      console.error(error)
      toast.error(error)
      return false
    } finally {
      isExporting.value = false
    }
  }

  return {
    exportLyrics,
    isExporting,
  }
}
