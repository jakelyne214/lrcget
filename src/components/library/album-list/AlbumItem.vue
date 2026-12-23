<template>
  <div
    class="group relative flex flex-col gap-2 p-3 rounded-2xl glass-surface hover:bg-black/10 dark:hover:bg-white/10 transition cursor-default"
    @click="album && $emit('openAlbum', album)"
  >
    <div
      class="relative w-full aspect-square rounded-xl overflow-hidden bg-black/10 dark:bg-white/5 flex items-center justify-center"
    >
      <img
        v-if="coverSrc"
        :src="coverSrc"
        :alt="album?.name"
        class="w-full h-full object-cover"
        loading="lazy"
      />
      <MusicNote v-else class="text-3xl text-neutral-400 dark:text-neutral-600" />

      <button
        v-if="album"
        class="absolute bottom-1.5 right-1.5 flex items-center justify-center h-8 w-8 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 backdrop-blur hover:bg-hoa-1100 transition"
        :disabled="album.id !== props.albumId"
        :aria-label="`Download lyrics for ${album?.name ?? ''}`"
        @click.stop.prevent="downloadLyricsMultiple"
      >
        <DownloadMultiple class="text-base" />
      </button>
    </div>

    <div v-if="album" class="flex flex-col min-w-0">
      <div class="font-bold text-sm text-neutral-800 dark:text-neutral-200 truncate">
        {{ album.name }}
      </div>
      <div class="text-xs text-neutral-500 dark:text-neutral-400 truncate">
        {{ album.artist_name }}
      </div>
      <div class="text-[0.7rem] text-neutral-500 dark:text-neutral-500">
        {{ album.tracks_count }} tracks
      </div>
    </div>
  </div>
</template>

<script setup>
import DownloadMultiple from '~icons/mdi/download-multiple'
import MusicNote from '~icons/mdi/music-note'
import { ref, onMounted, watch, computed } from 'vue'
import { invoke, convertFileSrc } from '@tauri-apps/api/core'
import { useDownloadTrigger } from '@/composables/download-options.js'

const props = defineProps({ albumId: { type: Number, required: true } })
defineEmits(['openAlbum'])

const album = ref(null)

const coverSrc = computed(() => {
  if (!album.value?.image_path) {
    return null
  }
  return convertFileSrc(album.value.image_path)
})

const downloadLyricsMultiple = useDownloadTrigger(() =>
  album.value?.id === props.albumId
    ? { type: 'album', id: album.value.id, name: album.value.name }
    : null
)

const loadAlbum = async id => {
  album.value = null
  const loaded = await invoke('get_album', { albumId: id })
  if (id === props.albumId) album.value = loaded
}

watch(
  () => props.albumId,
  async newId => {
    if (newId) {
      await loadAlbum(newId)
    }
  }
)

onMounted(async () => {
  await loadAlbum(props.albumId)
})
</script>
