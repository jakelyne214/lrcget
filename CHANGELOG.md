# Changelog

All notable changes to this fork are documented here. This project is based on
[tranxuanthang/lrcget](https://github.com/tranxuanthang/lrcget); only changes made in this fork
(starting after [jakelyne214/lrcget](https://github.com/jakelyne214/lrcget)) are listed.

## v2.3.2

### Added
- Automatic romaji/pinyin generation for synced lyrics: a "Generate romaji" button fills in every
  empty romaji line at once (never touches lines you already wrote), plus a per-line button to
  generate or regenerate just one line. Japanese goes through a real word segmenter (not a naive
  mora-by-mora converter), so output is properly word-spaced, uses correct conjugated readings and
  particle pronunciations (は → "wa", へ → "e"), and writes long vowels as doubled letters instead
  of macrons. Chinese text gets toned pinyin instead. Script is auto-detected per line.
- "Also contribute to LRCLIB" Romaji/Translation checkboxes in the publish dialog, unchecked by
  default — publishing now sends only the original synced lyrics unless you explicitly opt in to
  also contributing your romaji/translation.

### Fixed
- Hardened the synced lyrics editor's keyboard shortcuts (Space, Enter, arrow keys) so they can
  never also trigger the global now-playing player bar's shortcuts for the same keypress, instead
  of relying only on a single shared flag to keep the two apart.

## v2.3.1

### Added
- "Search on LRCLIB" and "Search on Google" buttons in the lyrics editor's empty state. LRCLIB
  search happens in-app (same as the LRCLIB tab, auto-filled with "Artist - Title"); if you pick a
  result, it opens straight back into that same track's editor instead of asking which track to
  associate it with. Google search opens an external browser search, for when LRCLIB has nothing.
- Colored "R"/"T" badges plus distinct violet/sky colors for the Romaji/Translation toggles and
  per-line fields, so the two are never confused — an empty field blinks with a bright glow, a
  filled one goes quiet/muted, making it obvious at a glance which lines still need attention.
- "No tracks/albums/artists found" message when a search in any of those tabs returns nothing,
  instead of silently showing an empty screen.

### Fixed
- Big "Save" button in the lyrics editor always reads "Save", even when an export format is
  checked (it still exports too — the label just no longer changes).
- A fixed-parameter-name bug in the shared search composable that silently no-op'd one of its
  internal updates (harmless in practice, but a real bug).

## v2.3.0

### Added
- Liquid-glass visual theme across the whole app (translucent surfaces, ambient glow), replacing
  the previous flat backgrounds.
- Album grid view with real cover art, sourced from embedded audio tags or sidecar image files
  (`cover.jpg`, `folder.png`, etc.), with automatic backfill during library scans.
- A side-panel lyrics layout as an alternative to the bottom ticker, with independent Plain /
  Synced / Romaji / Translation display toggles.
- Romaji and translation fields per synced line in the lyrics editor, with an optional merged
  `.lrc` export (extra lines sharing the original timestamp) for players that don't support
  separate romaji/translation fields (e.g. Poweramp).
- Per-line "snap end to next line's start" button in the sync editor, plus a header-wide "fix all
  gaps" action that applies it to every line at once.
- A "Search on Google" fallback button in Search Lyrics, for when LRCLIB has no match.

### Changed
- The lyrics editor's main button always reads "Save"; it saves to the database only, or also
  exports when a format is checked in the dropdown. The explicit database-only save moved into the
  dropdown as "Save only", with a caption clarifying it never writes files.
- Export format checkboxes (.txt / .lrc / embed) in the per-track editor now persist across tracks
  and app restarts, matching the behavior of the Download and library-wide Export popups.

### Fixed
- Album covers not appearing after a rescan: sidecar cover image files next to the audio file
  weren't being detected at all, only embedded pictures were.
- The side-panel layout didn't fully hide the bottom lyrics ticker for plain-lyrics-only tracks.
- Re-syncing a line's start time didn't shift its already-set end time by the same offset, so
  correcting a mistimed line (e.g. a slipped tap) could leave its end time overlapping the next
  line or occurring before the new start.
- Saving lyrics failed entirely with "missing field `start_ms`" whenever some lines were synced
  and others weren't yet. Partial sync progress can now be saved at any point.
- A pre-existing Windows-only test failure in the export path-building logic.
