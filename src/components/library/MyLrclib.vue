<template>
  <div
    v-show="props.isActive"
    class="flex flex-col justify-center gap-6 items-center w-full h-full p-4"
  >
    <!--<img src="@/assets/lrclib.png" class="w-20 h-20" />-->

    <div
      class="font-bold text-xs text-neutral-800 dark:text-neutral-400 select-none cursor-default"
    >
      Search with LRCLIB instance:
      <span
        class="glass-chip !text-neutral-800 dark:!text-neutral-300 !text-xs"
        >{{ lrclibInstance }}</span
      >
    </div>

    <form
      class="flex items-center rounded-full w-full max-w-screen-sm h-auto overflow-hidden glass-surface transition"
      :class="{ 'ring-2 ring-hoa-1100/40': inputActive }"
      @submit.prevent="onSubmit"
    >
      <input
        v-model="keyword"
        type="text"
        class="outline-none grow h-12 px-6 bg-transparent text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
        placeholder="Type a song title, album, or artist to find lyrics..."
        autofocus
        @focus="inputActive = true"
        @blur="inputActive = false"
      />
      <button class="rounded-full button button-normal h-10 w-10 mr-1">
        <Magnify />
      </button>
    </form>

    <Transition name="slide-fade">
      <SearchResult
        v-if="searchingKeyword"
        :keyword="searchingKeyword"
        :origin-track="originTrack"
        @back="handleBack"
      />
    </Transition>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import Magnify from '~icons/mdi/magnify'
import SearchResult from './my-lrclib/SearchResult.vue'
import { useGlobalState } from '../../composables/global-state'

const { lrclibInstance } = useGlobalState()

const props = defineProps({
  isActive: {
    type: Boolean,
    default: false,
  },
})

const searchingKeyword = ref('')
const keyword = ref('')
const inputActive = ref(false)
// Set when the search was triggered from a specific track's editor (see
// EditLyricsV2.vue's "Search on LRCLIB" button) so a found result can be
// inserted straight back into that track instead of asking which one.
const originTrack = ref(null)

const onSubmit = () => {
  originTrack.value = null
  searchingKeyword.value = keyword.value
}

const searchFor = (query, track = null) => {
  keyword.value = query
  searchingKeyword.value = query
  originTrack.value = track ?? null
}

const handleBack = () => {
  searchingKeyword.value = null
  originTrack.value = null
}

defineExpose({ searchFor })
</script>
