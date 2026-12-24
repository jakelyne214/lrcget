<template>
  <div
    ref="rowElement"
    class="group rounded-md transition-colors select-none"
    :class="rowClass"
    @mouseenter="emit('mouseenter', index)"
    @mouseleave="emit('mouseleave')"
    @click="emit('select', index)"
    @mousedown="handleMouseDown"
  >
    <div class="flex items-center gap-2 px-4 py-1.5 h-9">
      <div class="flex items-center gap-1 w-[3.5rem]">
        <button
          v-show="isLineControlsVisible"
          class="button p-1 rounded-full text-sm h-6 w-6"
          :class="line.start_ms ? 'button-normal' : 'button-disabled'"
          :disabled="!line.start_ms"
          title="Play line"
          @click.stop="emit('play-line', index)"
        >
          <Play />
        </button>
        <button
          v-show="isLineControlsVisible"
          class="button button-primary p-1 rounded-full text-sm h-6 w-6"
          :title="syncLineTitle"
          @click.stop="emit('sync-line', index)"
        >
          <Equal />
        </button>
      </div>

      <div class="relative flex-none">
        <button
          v-show="isLineControlsVisible && line.start_ms"
          class="button p-0.5 rounded-full text-xs h-5 w-5 bg-hoa-100 dark:bg-hoa-1500 text-hoa-800/70 dark:text-hoa-200/70 absolute -left-1.5 top-1/2 -translate-y-1/2 z-10"
          :title="rewindLineTitle"
          @click.stop="emit('rewind-line', index)"
        >
          <Rewind />
        </button>
        <div
          class="px-3 py-0.5 text-xs font-mono rounded-full bg-hoa-100 dark:bg-hoa-1500 text-hoa-1300 dark:text-hoa-200 min-w-[5.75rem] text-center"
          :class="{ 'font-bold': isLinePlaying }"
        >
          {{ timestampText }}
        </div>
        <button
          v-show="isLineControlsVisible && line.start_ms"
          class="button p-0.5 rounded-full text-xs h-5 w-5 bg-hoa-100 dark:bg-hoa-1500 text-hoa-800/70 dark:text-hoa-200/70 absolute -right-1.5 top-1/2 -translate-y-1/2 z-10"
          :title="forwardLineTitle"
          @click.stop="emit('forward-line', index)"
        >
          <Forward />
        </button>
      </div>

      <input
        v-if="isEditing"
        :ref="setLineInputRef"
        v-model="editingTextProxy"
        class="grow h-full px-2 rounded-md border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 outline-none"
        :class="{ 'font-bold': isLinePlaying }"
        @blur="emit('save-edit')"
        @keydown.enter.prevent="emit('save-edit')"
        @keydown.esc.prevent="emit('cancel-edit')"
      />

      <div
        v-else
        class="grow min-h-7 flex items-center px-2 rounded-md cursor-text"
        :class="
          isLinePlaying
            ? 'font-bold text-neutral-900 dark:text-white'
            : 'text-neutral-600 dark:text-neutral-400'
        "
        @click="emit('select', index)"
        @dblclick="emit('start-edit', index)"
      >
        <span
          class="mr-2 shrink-0 inline-block w-2 h-2 rounded-full border"
          :class="
            hasWordSync
              ? 'bg-emerald-500 border-emerald-500 dark:bg-emerald-400 dark:border-emerald-400'
              : 'bg-neutral-300 border-neutral-400 dark:bg-neutral-600 dark:border-neutral-500'
          "
          :title="hasWordSync ? 'Word synced' : 'Word not synced'"
          :aria-label="hasWordSync ? 'Word synced' : 'Word not synced'"
        />

        <template v-if="hasWordSync">
          <span
            v-for="(word, wordIndex) in line.words"
            :key="wordIndex"
            class="whitespace-pre-wrap"
            :class="{
              'text-yellow-600 dark:text-yellow-300 font-bold': wordIndex === currentWordIndex,
            }"
          >
            {{ word.text }}
          </span>
        </template>
        <template v-else>
          {{ line.text || ' ' }}
        </template>
      </div>

      <div class="flex-none flex gap-3">
        <div class="relative flex items-center">
          <button
            v-show="isLineControlsVisible && line.end_ms"
            class="button p-0.5 rounded-full text-xs h-5 w-5 bg-neutral-200 dark:bg-neutral-700 text-neutral-600/70 dark:text-neutral-300/70 absolute -left-1.5 top-1/2 -translate-y-1/2 z-10"
            :title="rewindEndTitle"
            @click.stop="emit('rewind-end', index)"
          >
            <Rewind />
          </button>
          <button
            v-show="isLineControlsVisible || hasEndTimestampDiffDirection"
            type="button"
            class="px-3 py-0.5 text-xs font-mono rounded-full min-w-[5.75rem] text-center"
            :class="endTimestampPillClass"
            :title="endTimestampPillTitle"
            :disabled="!hasEndTimestampDiffDirection"
            @click.stop="hasEndTimestampDiffDirection && emit('snap-end-to-next', index)"
          >
            {{ endTimestampText }}
          </button>
          <button
            v-show="isLineControlsVisible && line.end_ms"
            class="button p-0.5 rounded-full text-xs h-5 w-5 bg-neutral-200 dark:bg-neutral-700 text-neutral-600/70 dark:text-neutral-300/70 absolute -right-1.5 top-1/2 -translate-y-1/2 z-10"
            :title="forwardEndTitle"
            @click.stop="emit('forward-end', index)"
          >
            <Forward />
          </button>
        </div>

        <div class="flex items-center gap-1 mr-4 shrink-0">
          <button
            v-show="isLineControlsVisible"
            class="button bg-neutral-200 text-neutral-600 hover:bg-neutral-300 dark:bg-neutral-700 dark:text-neutral-300 hover:dark:bg-neutral-600 p-1 rounded-full text-sm h-6 w-6"
            :title="syncEndTitle"
            @click.stop="emit('sync-end', index)"
          >
            <Equal />
          </button>
          <button
            v-show="isLineControlsVisible || hasEndTimestampDiffDirection"
            class="button p-1 rounded-full text-sm h-6 w-6"
            :class="
              hasEndTimestampDiffDirection
                ? 'bg-hoa-1100 text-white hover:bg-hoa-1200'
                : 'button-disabled'
            "
            :disabled="!hasEndTimestampDiffDirection"
            title="Fix end timestamp to match next line's start"
            @click.stop="emit('snap-end-to-next', index)"
          >
            <AutoFix />
          </button>
        </div>
      </div>

      <div class="flex items-center gap-1 w-[3.5rem] justify-end">
        <button
          v-show="isLineControlsVisible"
          class="button p-1 rounded-full text-sm h-6 w-6 bg-neutral-200 hover:bg-neutral-300 dark:bg-neutral-700 hover:dark:bg-neutral-600 text-red-500 dark:text-red-400"
          title="Delete line"
          @click.stop="emit('delete-line', index)"
        >
          <Trash />
        </button>
      </div>
    </div>

    <div
      v-if="showRomaji || showTranslation"
      class="flex flex-col gap-1 pl-[10rem] pr-[9rem] pb-1.5 -mt-1"
    >
      <div v-if="showRomaji" class="flex items-center gap-1.5">
        <span
          class="shrink-0 w-4 h-4 flex items-center justify-center text-[0.6rem] font-bold rounded bg-violet-500 text-white"
          title="Romaji"
          >R</span
        >
        <input
          v-model="romajiProxy"
          type="text"
          placeholder="Romaji"
          class="w-full text-xs italic px-2 py-0.5 rounded bg-transparent border border-transparent hover:border-violet-300 dark:hover:border-violet-700 focus:border-violet-400 dark:focus:border-violet-600 outline-none"
          :class="
            romajiProxy
              ? 'text-neutral-500 dark:text-neutral-400'
              : 'font-bold placeholder:font-bold placeholder:opacity-100 placeholder:text-violet-700 dark:placeholder:text-violet-300 glow-empty-romaji'
          "
          @click.stop
          @mousedown.stop
        />
        <button
          v-if="line?.text"
          class="shrink-0 p-0.5 rounded text-violet-500 hover:text-violet-700 dark:text-violet-400 dark:hover:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/40"
          title="Auto-generate romaji for this line"
          @click.stop="emit('auto-romaji-line', index)"
        >
          <Translate class="text-xs" />
        </button>
      </div>
      <div v-if="showTranslation" class="flex items-center gap-1.5">
        <span
          class="shrink-0 w-4 h-4 flex items-center justify-center text-[0.6rem] font-bold rounded bg-sky-500 text-white"
          title="Translation"
          >T</span
        >
        <input
          v-model="translationProxy"
          type="text"
          placeholder="Translation"
          class="w-full text-xs px-2 py-0.5 rounded bg-transparent border border-transparent hover:border-sky-300 dark:hover:border-sky-700 focus:border-sky-400 dark:focus:border-sky-600 outline-none"
          :class="
            translationProxy
              ? 'text-neutral-500 dark:text-neutral-400'
              : 'font-bold placeholder:font-bold placeholder:opacity-100 placeholder:text-sky-700 dark:placeholder:text-sky-300 glow-empty-translation'
          "
          @click.stop
          @mousedown.stop
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import Play from '~icons/mdi/play'
import Equal from '~icons/mdi/equal'
import Rewind from '~icons/mdi/rewind'
import Forward from '~icons/mdi/fast-forward'
import Trash from '~icons/mdi/trash-can'
import AutoFix from '~icons/mdi/auto-fix'
import Translate from '~icons/mdi/translate'
import {
  syncedEditorShortcutBindings,
  withShortcutTitle,
} from '@/composables/edit-lyrics-v2/shortcutRegistry.js'

const props = defineProps({
  index: {
    type: Number,
    required: true,
  },
  line: {
    type: Object,
    required: true,
  },
  rowClass: {
    type: String,
    default: 'bg-transparent',
  },
  isLineControlsVisible: {
    type: Boolean,
    default: false,
  },
  endTimestampDiffDirection: {
    type: String,
    default: '',
  },
  isEditing: {
    type: Boolean,
    default: false,
  },
  editingText: {
    type: String,
    default: '',
  },
  timestampText: {
    type: String,
    default: '',
  },
  endTimestampText: {
    type: String,
    default: '',
  },
  setLineInputRef: {
    type: Function,
    required: true,
  },
  progressMs: {
    type: Number,
    default: 0,
  },
  showRomaji: {
    type: Boolean,
    default: false,
  },
  showTranslation: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits([
  'mouseenter',
  'mouseleave',
  'select',
  'mousedown-line',
  'play-line',
  'sync-line',
  'rewind-line',
  'update-romaji',
  'update-translation',
  'auto-romaji-line',
  'forward-line',
  'delete-line',
  'start-edit',
  'save-edit',
  'cancel-edit',
  'update:editing-text',
  'sync-end',
  'rewind-end',
  'forward-end',
  'snap-end-to-next',
])

const rowElement = ref(null)

const handleMouseDown = event => {
  // Ignore mousedown on interactive elements (buttons, inputs) so they
  // can handle their own click events without starting a drag selection.
  if (event.target.closest('button, input')) {
    return
  }
  emit('mousedown-line', props.index, event)
}

// Determine if this line is currently playing based on its own time range
const isLinePlaying = computed(() => {
  if (!Number.isFinite(props.line?.start_ms)) {
    return false
  }

  const startMs = props.line.start_ms
  const endMs = props.line?.end_ms

  // If end_ms is set, check if progress is within [start_ms, end_ms)
  if (Number.isFinite(endMs)) {
    return props.progressMs >= startMs && props.progressMs < endMs
  }

  // If no end_ms, use the old behavior: playing if progress >= start_ms
  // (This handles the case where end_ms hasn't been set yet)
  return props.progressMs >= startMs
})

const editingTextProxy = computed({
  get: () => props.editingText,
  set: value => emit('update:editing-text', value),
})

const romajiProxy = computed({
  get: () => props.line?.romaji || '',
  set: value => emit('update-romaji', props.index, value),
})

const translationProxy = computed({
  get: () => props.line?.translation || '',
  set: value => emit('update-translation', props.index, value),
})

const syncLineTitle = withShortcutTitle(
  'Sync line to current playback',
  syncedEditorShortcutBindings,
  'syncLineToPlayback'
)

const rewindLineTitle = withShortcutTitle(
  'Rewind line by 100ms',
  syncedEditorShortcutBindings,
  'rewindLine'
)

const forwardLineTitle = withShortcutTitle(
  'Forward line by 100ms',
  syncedEditorShortcutBindings,
  'forwardLine'
)

const syncEndTitle = withShortcutTitle(
  'Sync end timestamp to current playback',
  syncedEditorShortcutBindings,
  'syncLineEndToPlayback'
)

const rewindEndTitle = withShortcutTitle(
  'Rewind end timestamp by 100ms',
  syncedEditorShortcutBindings,
  'rewindLineEnd'
)

const forwardEndTitle = withShortcutTitle(
  'Forward end timestamp by 100ms',
  syncedEditorShortcutBindings,
  'forwardLineEnd'
)

const hasEndTimestampDiffDirection = computed(() => {
  return props.endTimestampDiffDirection === 'before' || props.endTimestampDiffDirection === 'after'
})

const endTimestampPillClass = computed(() => ({
  'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300':
    !hasEndTimestampDiffDirection.value,
  'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-950/70 cursor-pointer':
    props.endTimestampDiffDirection === 'before',
  'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-200 dark:hover:bg-rose-950/70 cursor-pointer':
    props.endTimestampDiffDirection === 'after',
  'opacity-50': !props.line?.end_ms,
}))

const endTimestampPillTitle = computed(() => {
  if (props.endTimestampDiffDirection === 'before') {
    return 'End timestamp is before next line start (gap) — click to fix'
  }

  if (props.endTimestampDiffDirection === 'after') {
    return 'End timestamp is after next line start (overlap) — click to fix'
  }

  return 'End timestamp'
})

// Check if line has word-by-word synced data
const hasWordSync = computed(() => {
  return props.line?.words && Array.isArray(props.line.words) && props.line.words.length > 0
})

// Determine the currently playing word index based on progressMs
const currentWordIndex = computed(() => {
  if (!hasWordSync.value || !props.line.words) {
    return -1
  }

  // Check if we're within the line's time range
  if (!isLinePlaying.value) {
    return -1
  }

  const words = props.line.words
  const lineEndMs = props.line?.end_ms

  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    const nextWord = words[i + 1]

    // Check if current time falls within this word's time window
    const wordStart = word.start_ms
    // Use next word's start_ms, or line's end_ms, or Infinity as fallback
    const wordEnd = nextWord ? nextWord.start_ms : Number.isFinite(lineEndMs) ? lineEndMs : Infinity

    if (props.progressMs >= wordStart && props.progressMs < wordEnd) {
      return i
    }
  }

  return -1
})

defineExpose({
  rowElement,
})
</script>

<style scoped>
/* Romaji/translation inputs blink with a bright glow while still empty, and
   go quiet/dark the moment they have content — so a filled-in line never
   looks like one that still needs attention, and can't be glanced over and
   typed into by mistake. */
@keyframes glow-pulse-romaji {
  0%,
  100% {
    box-shadow:
      0 0 0 1.5px rgba(167, 139, 250, 0.5),
      0 0 8px rgba(167, 139, 250, 0.5);
  }
  50% {
    box-shadow:
      0 0 0 2px rgba(167, 139, 250, 1),
      0 0 18px rgba(167, 139, 250, 0.95),
      0 0 30px rgba(167, 139, 250, 0.6);
  }
}

@keyframes glow-pulse-translation {
  0%,
  100% {
    box-shadow:
      0 0 0 1.5px rgba(56, 189, 248, 0.5),
      0 0 8px rgba(56, 189, 248, 0.5);
  }
  50% {
    box-shadow:
      0 0 0 2px rgba(56, 189, 248, 1),
      0 0 18px rgba(56, 189, 248, 0.95),
      0 0 30px rgba(56, 189, 248, 0.6);
  }
}

.glow-empty-romaji {
  animation: glow-pulse-romaji 2.2s ease-in-out infinite;
}

.glow-empty-translation {
  animation: glow-pulse-translation 2.2s ease-in-out infinite;
}
</style>
