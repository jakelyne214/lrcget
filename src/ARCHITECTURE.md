# LRCGET Frontend Architecture

## Architecture Overview

Vue 3 frontend in Tauri webview. Handles UI, playback, library browsing, lyric editing, and backend communication. Session state only; persistence in Rust/SQLite.

**Tech Stack**: Vue 3 (`<script setup>`), Vite, Tailwind CSS, Vue Final Modal, Floating Vue, Vue Toastification, TanStack Vue Virtual, CodeMirror, `unplugin-icons` + Iconify Material Design Icons (`@iconify-json/mdi`).

**Code Quality**: ESLint with Vue plugin + Prettier for formatting. Run `npm run lint` to check, `npm run format` to format.

**Core Patterns**:
| Pattern | Implementation |
|---------|---------------|
| Shell + modals | Main workspace + modal tasks (no router) |
| Composable state | Module-level refs, no store library |
| Backend-owned persistence | State from Rust commands, minimal client caching |
| Event-driven updates | Backend pushes scan/playback events |
| Virtualized lists | `@tanstack/vue-virtual` for large libraries |

## Project Structure

```
src/
├── App.vue                 # Root shell
├── main.js                 # Entry: plugins, Tailwind import
├── style.css               # Tailwind + custom classes
├── assets/                 # Static images
├── components/
│   ├── common/             # Reusable controls
│   ├── icons/              # Custom icons
│   ├── library/            # Library views + lyric edit/search
│   └── now-playing/        # Playback controls
├── composables/            # Shared state (player, downloader, search, edit)
└── utils/                  # Helpers (lyrics, durations, linting)
```

## State Management

Module-level ref composables (singletons by design):

| Composable           | Purpose                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useGlobalState()`   | `isHotkey`, `themeMode`, `lrclibInstance`                                                                                                                                       |
| `usePlayer()`        | `playingTrack`, `status`, `duration`, `progress`, `volume`. Supports both library tracks (with `id`) and file-based tracks (with `file_path`). Listens to `player-state` events |
| `useDownloader()`    | Download queue, progress, 500 ms + jitter request spacing, and LRCLIB cooldown pause. Loop started by App.vue at boot                                                             |
| `useExporter()`      | Mass export queue, progress; each queued track retains submitted formats. Used by ExportViewer modal                                                                                                                         |
| `useSearchLibrary()` | Shared search text and track-centric filters; used by Tracks, Albums, and Artists tabs |
| `useSearchLyrics()`  | Search modal state                                                                                                                                                              |
| `useEditLyricsV2()`  | Edit lyrics modal state                                                                                                                                                         |
| `useLibraryNavigation()` | Cross-tab navigation: clicking an album/artist name in `TrackItem.vue` or `NowPlaying.vue` switches to the Albums/Artists tab and opens the corresponding entity via `AlbumList`/`ArtistList` exposed methods |

**Boot Flow**: `main.js` → Vue app init → `App.vue` checks `get_init()` → shows `ChooseDirectory.vue` (setup) or `Library.vue` (main). Loads config, applies theme, starts downloader loop.

## Liquid Glass Theme & Lyrics Display Layout

Visual theme: frosted "glass" surfaces (`glass-surface` / `glass-surface-strong` / `glass-chip` classes in `style.css`, light + dark variants) applied to `#library-header`, `.modal-content` (all modals), the Now Playing bar, and the lyrics ticker/side panel. `App.vue` renders a decorative `.app-ambient-glow` layer (blurred accent-colored blobs, `position: fixed`, `-z-10`, `pointer-events-none`) behind everything; the content wrapper's own opaque background was removed so the glow shows through the glass panels' translucency and in the gaps between list rows.

**Lyrics display preferences** (`composables/lyrics-display.js`, module-level singleton, persisted in `localStorage` under `lrcget.lyricsDisplay` — deliberately not backend `config_data`):
- `layout`: `'ticker'` (default, bottom bar) or `'side'` (docked panel next to the library content). Chosen via `Config.vue`'s "Lyrics display" radio group, or implicitly by using the quick toggle.
- `showLyrics`, `showRomaji`, `showTranslation`: quick toggles, exposed as icon/chip buttons in `LibraryHeader.vue` (only shown when the currently playing track actually has synced lyrics / romaji / translation, mirroring the `hasAnyRomaji`/`hasAnyTranslation` pattern from the editor).

**Shared playback-lines logic** (`composables/now-playing/useSyncedLyricsLines.js`): parsing, current-line/word highlighting, and romaji/translation presence checks, used by both `LyricsViewer.vue` (ticker) and `LyricsSidePanel.vue` (side panel) so the two layouts can't drift apart. `NowPlaying.vue` renders `LyricsViewer` only when `layout === 'ticker' && showLyrics`; `Library.vue` renders `LyricsSidePanel` (beside `#library-content`, in a flex row) only when `layout === 'side' && showLyrics` and the playing track has non-instrumental synced lines. Plain (unsynced) lyrics always use `PlainLyricsViewer` in the ticker position regardless of layout mode — the side panel is specifically for synced lyrics.

**Test note:** any component that imports `usePlayer()` (directly or transitively) pulls in `composables/player.js`'s module-level `listen(...)` calls to `@tauri-apps/api/event`. Tests that dynamically import such a component (`export-workflows.test.js`, `download-options.test.js`, both of which import `LibraryHeader.vue`) must mock `@tauri-apps/api/event` the same way they mock `@tauri-apps/api/core`, or the `listen()` call throws (`window is not defined`) in Vitest's Node environment.

### Album Grid

`AlbumList.vue` renders a responsive glass-card grid instead of a flat list, virtualized **by row** (not by item) since `@tanstack/vue-virtual` doesn't natively support a reflowing grid:
- A `ResizeObserver` on the scroll container tracks `containerWidth`; `columnsCount` is derived from it (`MIN_CARD_WIDTH = 170`, `GAP = 16`), and `rowCount = ceil(albumIds.length / columnsCount)`.
- Each virtual "row" is a CSS grid (`grid-template-columns: repeat(columnsCount, minmax(0, 1fr))`) holding a slice of `albumIds` (`rowAlbumIds(rowIndex)`), so column count adapts to window width without re-virtualizing item-by-item.
- `estimateSize` uses `cardWidth + CARD_TEXT_HEIGHT` (76px) since each card is a square cover (`aspect-square`) plus title/artist/track-count text below it.
- `AlbumItem.vue` shows the cover via `convertFileSrc(album.image_path)` in an `<img>`, falling back to a generic `MusicNote` icon tile when `image_path` is null (no embedded art, or the album predates the cover-art scanner feature — see `src-tauri/ARCHITECTURE.md`'s Cover Art Extraction section). The per-album download button is an overlay on the cover, visible on hover.
- `ArtistList.vue` was deliberately left as a plain list — artists have no cover-art concept in this app.

## UI Architecture

**Main Shells**:

- `ChooseDirectory.vue` - Setup: folder picker, persists via `set_directories`, emits to trigger library view
- `Library.vue` - Header + tabbed panes (Tracks/Albums/Artists/MyLrclib) + `NowPlaying.vue`. Manages scan lifecycle (`scan-progress`, `scan-complete`, `scan_library`)
- `NowPlaying.vue` - Persistent bottom panel. Track metadata, seek/play/volume/speed, lyrics. Keyboard shortcuts (space/enter/arrows) disabled when typing or via `isHotkey` state

**Modals**: `Config.vue`, `About.vue`, `DownloadViewer.vue`

**Common Components**:

- `BaseModal.vue` — Reusable modal wrapper using Vue Final Modal with consistent styling
- `ConfirmModal.vue` — Simple confirmation modal for user actions (e.g., confirming close on unsaved changes)

## Library & Lyrics System

**Library Browsing**:

- Search via `useSearchLibrary()`; shared search text across Tracks/Albums/Artists tabs
- `MiniSearch.vue` with context-aware placeholder; filter dropdown hidden for Albums/Artists
- All tabs use virtualized lists (`@tanstack/vue-virtual`) with IDs only
- `TrackItem.vue` rows derive `instrumental` / `word-synced` / `synced` / `plain` from the joined `lyricsfile`; word-synced rows use the same gradient **Word Synced** badge as search results
- Right-clicking a `TrackItem.vue` row opens a small teleported context menu with **Show in file manager**, which invokes `reveal_track_in_file_manager` (errors surface as a toast). The menu closes on outside click, Escape, scroll, resize, or window blur
- Clickable album/artist names in track rows and the NowPlaying panel navigate to the respective tab and open the entity detail view (`AlbumTrackList`/`ArtistTrackList`)

**Lyrics Workflows**:

| Aspect | Details |
|--------|---------|
| **Display** | `LyricsViewer.vue` (synced) / `PlainLyricsViewer.vue`. Click to `seek()` |
| **Search** | `SearchLyrics.vue` + `Preview.vue` for LRCLIB lookup. Search results come from the lightweight v2 summaries and show availability badges (Word Synced / Synced / Plain / Instrumental); preview and apply fetch the selected record with `retrieve_lyrics_by_id` / `apply_lyrics`. Word-level highlight when the fetched lyricsfile has word timings. A "Search on Google" button (always visible next to Search, and emphasized in the no-results empty state) opens `https://www.google.com/search?q=<artist> <title> lyrics` in the OS default browser via `@tauri-apps/plugin-shell`'s `open()` (already permitted — `shell:allow-open` in `capabilities/*.json`), as a fallback the user can use with the existing "Paste LRC content" manual-entry flow in the editor. No other lyrics providers besides LRCLIB are integrated yet — see `lrcget-redesign-plan.md` memory for the Genius/Musixmatch/NetEase evaluation. |
| **Normalization** | `normalizeLrclibLyrics()` derives plain/synced/instrumental from `lyricsfile` when LRCLIB omits direct fields |
| **Edit/Publish** | `EditLyricsV2.vue` + `useEditLyricsV2Publish.js` + `useEditLyricsV2Export.js`. For detailed editor behavior, see **Edit/Publish Details** below. |
| **Keyboard Shortcuts** | `KeyboardShortcutsModal.vue` + shared registry in `composables/edit-lyrics-v2/shortcutRegistry.js`. See **Keyboard Shortcuts Details** below. |
| **Mass Export** | `LibraryHeader.vue` → `ExportViewer.vue` → `useExporter()` queue → `export_track_lyrics` per track |
| **My LRCLIB** | User workflows (preview, edit, publish, flag) in `my-lrclib/` |
| **Track Association** | My LRCLIB edit flow: `prepare_lrclib_lyricsfile()` → `AssociateTrackModal.vue` → `EditLyricsV2.vue` with `trackId: null` (temporary association only) |

### Download and Export preferences

`Library.vue` mounts one `DownloadOptionsPopup.vue` for the library-wide button and the album/artist row and detail Download actions. `useDownloadOptions()` owns the shared draft, hydration, submission, and queue preparation. `useDownloadTrigger()` captures an immutable target ID/name and the clicked anchor; row triggers hold no separate popup or preference state. Scrolling outside the popup, recycling/unmounting its trigger, Escape, or dismissal clears the draft. Late hydration or hide events from an older target cannot change the new session. Only confirmation saves preferences and queues tracks for the captured target with the confirmed filters. The manual Export popup stays separate. `useExportPreferences()` (`composables/export-preferences.js`) provides one reactive source backed by `get_config` / scoped `set_export_preferences` commands. Both popups load drafts on opening and save only on submission; dismissing discards drafts. No browser storage is used. Popup styling is scoped to `DownloadOptionsPopup.vue` and manual Export in `LibraryHeader.vue`: theme-aware error text, readable disabled actions, darker accent action backgrounds for text contrast, and viewport-bounded scrolling.

The Download popup also drafts the three existing Configuration “Download lyrics for” choices above a separator and the auto-export controls. `utils/download-filter.js` matches Configuration’s skip-flag mapping (plain-flag precedence), and submission saves those existing flags with export preferences in one scoped update. Queue filters use the captured submission, not returned/re-read config. Configuration remains available and refreshes from `get_config` before opening. The popup contains controls and actionable errors without explanatory export copy.

Shared fields are `export_txt`, `export_lrc`, and `export_embedded`. `auto_export_enabled` belongs only to Download. Download updates applicable format choices when enabled; turning it off preserves all formats. Manual Export does not update the toggle. Both popups show the embedded choice under the experimental `try_embed_lyrics` gate and preserve its remembered value when disabled. Defaults: auto-export off, LRC selected, TXT/embedded off. Automatic export accepts embed-only batches when the gate is enabled; at least one effective format is required.

`downloader.js` queues `{ trackId, autoExport }` entries; `autoExport` is an immutable TXT/LRC/embedded snapshot or null. The album/artist row actions (`AlbumItem.vue`, `ArtistItem.vue`) and detail actions (`AlbumTrackList.vue`, `ArtistTrackList.vue`) use the same popup and snapshots as Download All. Scope queries use `get_album_track_ids` / `get_artist_track_ids` with the submitted skip flags; library-wide queries retain their existing presence filters. Single-track Download, Apply, and editor saves are unchanged. `export.js` queues `{ trackId, formats }` with immutable ordered TXT/LRC/embedded selections. Subsequent submissions cannot mutate queued batches.

`download_lyrics` returns a string on success, with post-save export failures appended and kept on the existing green success/FOUND log path in `DownloadViewer.vue`. On failure it rejects with a structured `DownloadLyricsError`. Batch downloads use the retry policy and the queue pauses on rate-limit errors; see **Download Queue** below. The shared writers still overwrite targets and delete the opposite sidecar; format-operation success does not imply both files remain.

### Download Queue

- `useDownloader()` processes one track at a time.
- Requests are spaced by **500 ms + 0–250 ms jitter** to stay under LRCLIB's per-IP rate limit.
- On failure, `download_lyrics` rejects with a structured error object (`kind`, `message`, `retryAfterSecs`, `scope`).
- On a rate-limit/server-overload error with `retryAfterSecs`, the queue pauses before the next track and `DownloadViewer.vue` shows a countdown. The Rust client also enforces its own cooldown, so the frontend pause is a UI/queue-level complement rather than the sole guard.

### Edit/Publish Details

`EditLyricsV2.vue` combines CodeMirror plain editing and synced editing with a word timing lane.

- Props/context: `audioSource` (playback source), `lyricsfile` (editing target), `trackId` (save behavior)
- Instrumental mode: toggle via `PlainLyricsEmptyState.vue` / `SyncedLyricsEmptyState.vue`
- Publish/export: handled by `useEditLyricsV2Publish.js` and `useEditLyricsV2Export.js`
- Publish/flag write retries: on explicit 429/503, Rust retries up to 3 times with a fresh challenge/PoW token. The progress table shows `Retrying...` during the wait; the payload is never replayed with the same one-time token.
- Synced lines: multi-line selection via drag and Ctrl/Cmd+click, with floating bulk rewind/forward/delete toolbar
- Synced line nudge shortcuts: `Left`/`Right` adjust selected line start by `-/+100ms`; `Shift+Left`/`Shift+Right` adjust selected line end by `-/+100ms`
- End timestamp visibility: in synced rows, the end timestamp pill stays visible even without hover when it differs from the next line's start timestamp (helps surface gaps/overlaps), and color-codes direction (`before` = gap, `after` = overlap)
- Gap/overlap fixing: clicking a mismatched end-timestamp pill, or the dedicated per-line wand button next to it (`SyncedLyricsLineRow.vue`, shown when `hasEndTimestampDiffDirection`), both snap that line's end to the next line's start (`snapEndToNextLineStart`). A header button (shown only when gaps exist, badged with the count) runs `fixAllLineEndGaps()` to make every line's end match the next line's start in one click. Lines are only ever auto-linked once at first sync (see `syncLineToCurrentProgress`'s `shouldSetPrevEndMs` guard) — these actions are the way to re-link a line whose end was later edited independently.
- Re-syncing an already-synced line's start (`syncLineToCurrentProgress`, e.g. fixing a mis-tapped shortcut) shifts that line's own `end_ms` by the same offset as the start — not just its word boundaries, which already shifted this way — so correcting a slipped tap preserves the line's duration instead of leaving a stale end behind the new start. The shifted end is clamped to never go below the new start. Covered by `useEditLyricsV2Document.test.js`.
- Romaji/translation: optional per-line `romaji`/`translation` string fields (see `LYRICSFILE_CONCEPT.md`), editor-only — the Rust backend never reads or writes them. Two header toggles ("Romaji"/"Translation") show/hide an extra editable row per synced line; `useEditLyricsV2Document.js` exposes `updateLineRomaji`/`updateLineTranslation`/`hasAnyRomaji`/`hasAnyTranslation`. The Now Playing `LyricsViewer.vue` shows them under the active line in the expanded view, gated by its own per-device toggles persisted in `localStorage` (not backend config). Export opt-in: the export dropdown's "+ Romaji"/"+ Translation" checkboxes (enabled only alongside `.lrc`) interleave each layer as an extra same-timestamp LRC line via `buildMergedLyricsfileForExport()` (`src/utils/lyricsfile.js`), built as a throwaway document passed only to that one `export_lyrics` call — `.txt`/embedded export and LRCLIB publishing always use the canonical single-line content
- Player bar: playback speed control (`0.5x`-`2.0x`)
- Line status: each synced line row shows a tiny word-sync status dot
- Word timing: multi-separator selection (Ctrl/Cmd+click + Shift+click), merge separators (`Delete`/`Backspace`), hover split preview snapped to grapheme boundaries, double-click split at cursor, and `Z` syncs selected separator then advances (last-word sync advances to next line)
- Narrow segment hint: when a segment is too narrow to show text, a visible hint is rendered beneath it with the next word text
- Boundary sync: can cascade adjacent boundaries so sync is not blocked by intervening separators, while staying within line bounds
- Reset behavior: clears persisted word timings and reloads default (non-persisted) segmentation
- Line-start sync behavior: syncing line start shifts existing word boundaries by the same offset
- Selection behavior: selecting a synced line starts at the second boundary by default

### Keyboard Shortcuts Details

Shortcut behavior and shortcut-menu content share one canonical registry:

- Definitions live in `composables/edit-lyrics-v2/shortcutRegistry.js`
- Runtime handlers consume that registry: `useEditLyricsV2Hotkeys.js`, `useEditLyricsV2SyncedHotkeys.js`, `useEditLyricsV2WordTimingHotkeys.js`
- Menu data (`keyboardShortcuts.js`) is derived from the same registry
- Result: shortcut behavior and displayed shortcut menu stay in sync
- Shortcut-aware button tooltips are also derived from the same registry (e.g., `Sync line to current playback (Space)`)
- Shortcuts are configurable via registry override APIs (`setShortcutOverride`, `resetShortcutOverride`, `resetAllShortcutOverrides`) and persisted in browser `localStorage`
- `KeyboardShortcutsModal.vue` includes a Configure mode window to remap shortcuts by key capture and reset per-shortcut or all shortcuts
- Configure mode detects duplicate shortcut assignments and shows warnings both globally and per conflicting shortcut
- Configure mode shows capture/result feedback through button color states (listening, assigned, canceled, reset)
- Modified shortcuts (customized from defaults) are highlighted via key chip and reset-button colors
- Access: header keyboard icon and `Ctrl+/` open `KeyboardShortcutsModal.vue`

Utils: `src/utils/` (parsing, linting), Composables: `composables/edit-lyrics-v2/`, `composables/export.js`. Default word timing tokenization uses backend `segment_words` (Charabia), with frontend tokenizer fallback.

## Technical Details

**Styling**: Tailwind CSS + custom classes in `style.css`. Primary accent palette (`hoa`) from `tailwind.config.cjs`. Structural colors (backgrounds, text, borders) use Tailwind's default `neutral` scale. Dark mode via `html.dark`. Semantic classes: `.button`, `.input`, `.select`, `.modal-content`, `.link`.

**Icons**: Icons are imported directly per-file from `~icons/mdi/*` (powered by `unplugin-icons` in `vite.config.js`). Avoid adding `mdue`; use MDI icon imports instead.

**Utilities**: `src/utils/` — duration formatting, line counts, lyric parsing/linting, Lyricsfile YAML helpers (including LRCLIB payload normalization for lyricsfile-first responses).

### Playback System

The player supports two types of tracks via a unified `PlayableTrack` type:

| Track Source       | Required Fields | Backend Command                               |
| ------------------ | --------------- | --------------------------------------------- |
| Library (Database) | `id`            | `play_track({ trackId: id, ...metadata })`    |
| File Picker        | `file_path`     | `play_track({ filePath: path, ...metadata })` |

**`usePlayer().playTrack(track)`** automatically detects the track source:

- If `track.id` is present → Database track, fetches full data from SQLite
- If only `track.file_path` is present → File-based track, metadata extracted from file or provided directly

This enables the V2 lyrics editor to support playback for:

- Scanned library tracks (full features)
- Arbitrary files from file picker (full features)
- Tracks without audio (disabled playback, manual timestamp editing only)

## Testing

**Framework**: Vitest. Run `npm test` (once) or `npm run test:watch` (watch mode).

Tests live next to the source files they exercise (e.g. `word-tokenizer.test.js` for `word-tokenizer.js`). Add tests for any utilities that involve non-trivial branching logic (e.g. parsing, tokenization, transformations). `export-workflows.test.js` verifies shared preferences and batch snapshots with mocked commands. `download-options.test.js` uses a minimal Vue renderer to exercise all four album/artist trigger setups, recycling/unmount lifecycle, target isolation, and scope queries without a DOM or real downloads. DOM component tests are not yet set up.
