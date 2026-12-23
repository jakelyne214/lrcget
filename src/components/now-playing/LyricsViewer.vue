<template>
  <transition name="slide-fade" mode="out-in">
    <div
      v-if="syncedLines.length > 0 && duration != null && progress != null"
      class="flex flex-col gap-1 relative"
    >
      <transition name="slide-fade" mode="out-in">
        <div
          v-if="expanded"
          class="full-viewer absolute bottom-0 left-0 w-full h-[40vh] glass-surface rounded-t-2xl overflow-hidden"
        >
          <div class="relative h-full">
            <div class="flex justify-center items-center h-6 w-full relative z-10">
              <button
                class="text-xl text-neutral-800 dark:text-neutral-400 w-full flex justify-center"
                type="button"
                @click="expand"
              >
                <DragHorizontal />
              </button>
            </div>

            <div
              id="full-lyrics-container"
              class="h-full text-center transition"
              :style="{ transform: fullViewTransform }"
            >
              <p
                v-for="(line, index) in syncedLines"
                :key="index"
                class="transition"
                :class="{
                  'font-bold text-neutral-800 dark:text-neutral-200': isLinePlaying(line, index),
                  'text-neutral-800/70 hover:text-neutral-800/80 hover:cursor-pointer dark:text-neutral-400/70 dark:hover:text-neutral-300/80':
                    !isLinePlaying(line, index),
                }"
                @click="onLineClick(line)"
              >
                <template v-if="hasWordSync(syncedLines, index)">
                  <span
                    v-for="(word, wordIndex) in getLineWords(syncedLines, index)"
                    :key="wordIndex"
                    class="whitespace-pre-wrap"
                    :class="{
                      'text-yellow-500 dark:text-yellow-400':
                        isLinePlaying(line, index) &&
                        isWordPlaying(syncedLines, index, wordIndex, progressMs),
                    }"
                    >{{ word.text }}</span
                  >
                </template>
                <template v-else>
                  {{ line.text }}
                </template>

                <span v-if="showRomaji && line.romaji" class="block text-sm italic opacity-70">
                  {{ line.romaji }}
                </span>
                <span v-if="showTranslation && line.translation" class="block text-sm opacity-70">
                  {{ line.translation }}
                </span>
              </p>
            </div>

            <button
              class="z-10 absolute bottom-2 right-2 flex items-center gap-1 px-3 py-1 rounded text-xs font-bold glass-chip"
              type="button"
              :aria-label="copied ? 'Copied' : 'Copy'"
              @click.stop="onCopy"
            >
              <ContentCopy class="w-4 h-4" />
              <span>{{ copied ? 'Copied' : 'Copy' }}</span>
            </button>

            <div
              class="absolute top-0 left-0 w-full h-10 bg-gradient-to-b from-white/70 dark:from-neutral-900/70 pointer-events-none"
            />
            <div
              class="absolute bottom-0 left-0 w-full h-10 bg-gradient-to-t from-white/70 dark:from-neutral-900/70 pointer-events-none"
            />
          </div>
        </div>
      </transition>

      <div
        class="mini-viewer transition cursor-pointer top-0 left-0 w-full h-12 glass-surface rounded-t-2xl mb-2 flex flex-col"
        :class="{ 'invisible opacity-0': expanded }"
        @click="expand"
      >
        <div class="flex justify-center items-center h-4 w-full">
          <button
            class="text-xl text-neutral-800 dark:text-neutral-400 w-full flex justify-center"
            type="button"
          >
            <DragHorizontal />
          </button>
        </div>

        <transition name="slide-fade" mode="out-in">
          <div
            :key="currentLyrics"
            class="flex w-full justify-center items-center text-neutral-800 dark:text-neutral-200 text-sm grow font-bold"
          >
            <template v-if="hasWordSync(syncedLines, primaryPlayingLineIndex)">
              <span
                v-for="(word, wordIndex) in getLineWords(syncedLines, primaryPlayingLineIndex)"
                :key="wordIndex"
                class="whitespace-pre-wrap"
                :class="{
                  'text-yellow-500 dark:text-yellow-400': isWordPlaying(
                    syncedLines,
                    primaryPlayingLineIndex,
                    wordIndex,
                    progressMs
                  ),
                }"
                >{{ word.text }}</span
              >
            </template>
            <template v-else>
              {{ currentLyrics }}
            </template>
          </div>
        </transition>
      </div>
    </div>
  </transition>
</template>

<script setup>
import DragHorizontal from '~icons/mdi/drag-horizontal'
import ContentCopy from '~icons/mdi/content-copy'
import { ref, watch, nextTick, computed, toRef } from 'vue'
import { useSyncedLyricsLines } from '@/composables/now-playing/useSyncedLyricsLines.js'
import { useLyricsDisplay } from '@/composables/lyrics-display.js'

const props = defineProps({
  duration: { type: Number, default: 0 },
  progress: { type: Number, default: 0 },
  lyricsfile: { type: String, default: '' },
})
const emit = defineEmits(['lyricsClicked'])

const expanded = ref(false)
const currentLineElementOffset = ref(null)
const copied = ref(false)

const { showRomaji, showTranslation } = useLyricsDisplay()

const {
  syncedLines,
  progressMs,
  isLinePlaying,
  primaryPlayingLineIndex,
  hasWordSync,
  getLineWords,
  isWordPlaying,
} = useSyncedLyricsLines({
  lyricsfile: toRef(props, 'lyricsfile'),
  progress: toRef(props, 'progress'),
})

const currentLyrics = computed(() => {
  const index = primaryPlayingLineIndex.value
  if (index === null || index < 0 || index >= syncedLines.value.length) {
    return '…'
  }
  const line = syncedLines.value[index]
  return line?.text || '…'
})

// For expanded view scrolling: use the primary playing line for scroll position
const updateCurrentLineElementOffset = () => {
  const newCurrentIndex = primaryPlayingLineIndex.value

  if (newCurrentIndex === -1) {
    currentLineElementOffset.value = null
    return
  }

  const fullLyricsContainerEl = document.getElementById('full-lyrics-container')
  if (fullLyricsContainerEl) {
    const currentLyricsLine = Array.from(fullLyricsContainerEl.children)[newCurrentIndex]
    if (currentLyricsLine) {
      currentLineElementOffset.value = currentLyricsLine.offsetTop
    }
  }
}

const fullViewTransform = computed(() => {
  if (!currentLineElementOffset.value) {
    return `translateY(calc(50% - 2.5em))`
  }

  return `translateY(calc(50% - 2.5em - ${currentLineElementOffset.value}px))`
})

const expand = () => {
  expanded.value = !expanded.value
  nextTick(() => {
    updateCurrentLineElementOffset()
  })
}

const onLineClick = line => {
  emit('lyricsClicked', { timestamp: line.start_ms / 1000 })
}

const onCopy = async () => {
  try {
    const text = syncedLines.value.map(l => l.text).join('\n')
    if (!text) return
    await navigator.clipboard.writeText(text)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {
    // swallow
  }
}

watch(
  () => props.progress,
  () => {
    updateCurrentLineElementOffset()
  },
  { immediate: true }
)
</script>

<style scoped>
.slide-fade-enter-active {
  transition: all 0.05s ease-out;
}

.slide-fade-leave-active {
  transition: all 0.05s cubic-bezier(1, 0.5, 0.8, 1);
}

.slide-fade-leave-to {
  transform: translateY(-20px);
  opacity: 0;
}

.slide-fade-enter-from {
  transform: translateY(20px);
  opacity: 0;
}
</style>
