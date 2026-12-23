<template>
  <div
    class="w-[22rem] flex-none flex flex-col gap-2 p-4 rounded-2xl glass-surface overflow-hidden"
  >
    <div
      class="text-xs font-bold uppercase tracking-wide text-neutral-500 dark:text-neutral-400 pb-2 border-b border-black/5 dark:border-white/10 truncate"
    >
      Letra<span v-if="trackTitle"> — {{ trackTitle }}</span>
    </div>

    <div
      ref="linesContainer"
      class="grow overflow-y-auto flex flex-col gap-4 py-2"
      style="mask-image: linear-gradient(to bottom, transparent, black 6%, black 92%, transparent)"
    >
      <p
        v-for="(line, index) in syncedLines"
        :key="index"
        :ref="el => setLineRef(el, index)"
        class="transition cursor-pointer leading-snug"
        :class="isLinePlaying(line, index) ? 'opacity-100' : 'opacity-45 hover:opacity-70'"
        @click="onLineClick(line)"
      >
        <span
          class="text-[0.95rem]"
          :class="
            isLinePlaying(line, index)
              ? 'font-bold text-hoa-1200 dark:text-hoa-400'
              : 'font-medium text-neutral-700 dark:text-neutral-300'
          "
        >
          <template v-if="hasWordSync(syncedLines, index)">
            <span
              v-for="(word, wordIndex) in getLineWords(syncedLines, index)"
              :key="wordIndex"
              class="whitespace-pre-wrap"
              :class="{
                'text-yellow-600 dark:text-yellow-400':
                  isLinePlaying(line, index) &&
                  isWordPlaying(syncedLines, index, wordIndex, progressMs),
              }"
              >{{ word.text }}</span
            >
          </template>
          <template v-else>
            {{ line.text || ' ' }}
          </template>
        </span>

        <template v-if="isLinePlaying(line, index)">
          <span
            v-if="showRomaji && line.romaji"
            class="block text-xs italic text-neutral-500 dark:text-neutral-400 mt-0.5"
          >
            {{ line.romaji }}
          </span>
          <span
            v-if="showTranslation && line.translation"
            class="block text-xs text-neutral-600 dark:text-neutral-400 mt-0.5"
          >
            {{ line.translation }}
          </span>
        </template>
      </p>
    </div>
  </div>
</template>

<script setup>
import { nextTick, toRef, watch, ref } from 'vue'
import { useSyncedLyricsLines } from '@/composables/now-playing/useSyncedLyricsLines.js'
import { useLyricsDisplay } from '@/composables/lyrics-display.js'

const props = defineProps({
  lyricsfile: { type: String, default: '' },
  progress: { type: Number, default: 0 },
  trackTitle: { type: String, default: '' },
})
const emit = defineEmits(['lyricsClicked'])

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

const onLineClick = line => {
  emit('lyricsClicked', { timestamp: line.start_ms / 1000 })
}

const lineElements = ref([])
const setLineRef = (el, index) => {
  lineElements.value[index] = el || undefined
}

watch(primaryPlayingLineIndex, index => {
  nextTick(() => {
    lineElements.value[index]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  })
})
</script>
