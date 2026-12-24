<template>
  <div v-show="props.isActive" ref="parentRef" class="p-4 overflow-y-auto h-full">
    <div
      v-if="albumIds.length === 0 && searchValue"
      class="h-full flex flex-col items-center justify-center text-center text-neutral-500 dark:text-neutral-400"
    >
      <Magnify class="text-3xl mb-2 opacity-50" />
      <div class="text-sm">No albums found for "{{ searchValue }}"</div>
    </div>

    <div v-else :style="{ height: `${totalSize}px`, width: '100%', position: 'relative' }">
      <div
        v-for="virtualRow in virtualRows"
        :key="virtualRow.key"
        :style="{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: `${virtualRow.size}px`,
          transform: `translateY(${virtualRow.start}px)`,
        }"
      >
        <div
          class="grid gap-4"
          :style="{ gridTemplateColumns: `repeat(${columnsCount}, minmax(0, 1fr))` }"
        >
          <AlbumItem
            v-for="albumId in rowAlbumIds(virtualRow.index)"
            :key="albumId"
            :album-id="albumId"
            @open-album="openAlbum"
          />
        </div>
      </div>
    </div>

    <Transition name="slide-fade">
      <AlbumTrackList v-if="currentAlbum" :album="currentAlbum" @back="currentAlbum = null" />
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import AlbumItem from './album-list/AlbumItem.vue'
import AlbumTrackList from './album-list/AlbumTrackList.vue'
import { useVirtualizer } from '@tanstack/vue-virtual'
import { invoke } from '@tauri-apps/api/core'
import Magnify from '~icons/mdi/magnify'
import { useSearchLibrary } from '@/composables/search-library.js'

const props = defineProps({ isActive: { type: Boolean, default: false } })

const MIN_CARD_WIDTH = 170
const GAP = 16
const CARD_TEXT_HEIGHT = 76

const albumIds = ref([])
const parentRef = ref(null)
const currentAlbum = ref(null)
const containerWidth = ref(0)

const { searchValue } = useSearchLibrary()

const columnsCount = computed(() => {
  if (containerWidth.value <= 0) {
    return 1
  }
  return Math.max(1, Math.floor((containerWidth.value + GAP) / (MIN_CARD_WIDTH + GAP)))
})

const cardWidth = computed(() => {
  const cols = columnsCount.value
  return (containerWidth.value - (cols - 1) * GAP) / cols
})

const rowCount = computed(() => Math.ceil(albumIds.value.length / columnsCount.value))

const rowAlbumIds = rowIndex => {
  const start = rowIndex * columnsCount.value
  return albumIds.value.slice(start, start + columnsCount.value)
}

const rowVirtualizer = useVirtualizer(
  computed(() => ({
    count: rowCount.value,
    getScrollElement: () => parentRef.value,
    estimateSize: () => cardWidth.value + CARD_TEXT_HEIGHT,
    overscan: 3,
    paddingStart: 8,
    gap: GAP,
  }))
)

const virtualRows = computed(() => rowVirtualizer.value.getVirtualItems())

const totalSize = computed(() => rowVirtualizer.value.getTotalSize())

const openAlbum = async album => {
  currentAlbum.value = album
}

const openAlbumById = async id => {
  try {
    const album = await invoke('get_album', { albumId: id })
    currentAlbum.value = album
  } catch (error) {
    console.error(error)
  }
}

defineExpose({ openAlbumById })

const getAlbumIds = async () => {
  albumIds.value = []
  try {
    albumIds.value = await invoke('get_album_ids', {
      searchQuery: searchValue.value,
    })
  } catch (error) {
    console.error(error)
  }
}

let resizeObserver = null

onMounted(async () => {
  if (parentRef.value) {
    containerWidth.value = parentRef.value.clientWidth
    resizeObserver = new ResizeObserver(entries => {
      containerWidth.value = entries[0].contentRect.width
    })
    resizeObserver.observe(parentRef.value)
  }

  if (props.isActive) {
    await getAlbumIds()
  }
})

onUnmounted(() => {
  resizeObserver?.disconnect()
})

watch(
  () => props.isActive,
  async () => {
    if (props.isActive) {
      await getAlbumIds()
    }
  }
)

watch(searchValue, async () => {
  if (props.isActive) {
    await getAlbumIds()
  }
})
</script>
