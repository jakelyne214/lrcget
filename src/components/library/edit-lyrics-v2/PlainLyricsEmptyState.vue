<template>
  <div class="absolute bottom-16 left-1/2 -translate-x-1/2 px-3 z-10">
    <div
      class="w-full max-w-lg rounded-2xl glass-surface-strong p-5"
    >
      <h3 class="text-base font-semibold text-neutral-900 dark:text-neutral-200">No plain lyrics yet</h3>
      <p class="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
        Import from synced lyrics or add plain lyrics manually.
      </p>

      <div class="mt-4 flex flex-wrap gap-2">
        <button
          class="button px-2 py-1 text-xs rounded-full"
          :class="canImportFromSynced ? 'button-normal' : 'button-disabled'"
          :disabled="!canImportFromSynced"
          @click="emit('import-lines-from-synced')"
        >
          Import from synced lyrics
        </button>
        <button
          class="button button-normal px-2 py-1 text-xs rounded-full"
          @click="emit('add-line-manually')"
        >
          Add line manually
        </button>
        <button
          class="button button-normal px-2 py-1 text-xs rounded-full"
          @click="emit('mark-as-instrumental')"
        >
          Mark as instrumental
        </button>
        <button
          class="button button-normal px-2 py-1 text-xs rounded-full inline-flex items-center gap-1"
          title="Search for this song's lyrics on LRCLIB"
          @click="emit('search-on-lrclib')"
        >
          <Web class="text-sm" />
          Search on LRCLIB
        </button>
        <button
          class="button button-normal px-2 py-1 text-xs rounded-full inline-flex items-center gap-1"
          title="Open a Google search for this song's lyrics"
          @click="searchOnGoogle(artistName, title)"
        >
          <Google class="text-sm" />
          Search on Google
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import Web from '~icons/mdi/web'
import Google from '~icons/mdi/google'
import { useExternalLyricsSearch } from '@/composables/external-lyrics-search.js'

defineProps({
  canImportFromSynced: {
    type: Boolean,
    default: false,
  },
  title: {
    type: String,
    default: '',
  },
  artistName: {
    type: String,
    default: '',
  },
})

const emit = defineEmits([
  'import-lines-from-synced',
  'add-line-manually',
  'mark-as-instrumental',
  'search-on-lrclib',
])
const { searchOnGoogle } = useExternalLyricsSearch()
</script>
