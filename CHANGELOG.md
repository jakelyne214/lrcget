# Changelog

All notable changes to this fork are documented here. This project is based on
[tranxuanthang/lrcget](https://github.com/tranxuanthang/lrcget); only changes made in this fork
(starting after [jakelyne214/lrcget](https://github.com/jakelyne214/lrcget)) are listed.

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
