use anyhow::Result;
use lofty::error::LoftyError;
use lofty::file::AudioFile;
use lofty::file::TaggedFileExt;
use lofty::picture::MimeType;
use lofty::read_from_path;
use lofty::tag::Accessor;
use std::path::Path;
use thiserror::Error;

/// Sidecar cover file keywords to look for in a track's directory, in
/// priority order, when the audio file has no embedded picture. Many
/// libraries (rips, torrents, tools like Mp3tag without "embed cover"
/// enabled, scanned CD booklets) ship cover art this way instead of in the
/// tag itself. A candidate file's name (extension stripped) is matched
/// after lowercasing and stripping any leading digits/separators (so
/// `"07 Front.jpg"` matches `"front"`, but `"00 Booklet Front.jpg"` does not
/// — its remainder is `"booklet front"`, not `"front"`).
const SIDECAR_COVER_KEYWORDS: &[&str] = &["cover", "folder", "front", "album", "albumart"];

fn normalized_file_stem(entry_path: &Path) -> Option<String> {
    let stem = entry_path.file_stem()?.to_str()?;
    let trimmed = stem.trim_start_matches(|ch: char| {
        ch.is_ascii_digit() || ch.is_whitespace() || matches!(ch, '.' | '-' | '_')
    });
    Some(trimmed.trim().to_lowercase())
}

/// A cover picture for an album, either embedded in an audio file's tag or
/// found as a sidecar image file next to it.
pub struct CoverArt {
    pub data: Vec<u8>,
    pub mime_type: MimeType,
}

impl CoverArt {
    /// Find cover art for an audio file: first its embedded picture, falling
    /// back to a sidecar cover image file in the same directory.
    /// Returns `None` on any failure (unreadable file, no tag, no picture,
    /// no sidecar file) — missing cover art is never an error, just an
    /// album without one.
    pub fn from_path(path: &Path) -> Option<Self> {
        Self::from_embedded_picture(path).or_else(|| Self::from_sidecar_file(path))
    }

    fn from_embedded_picture(path: &Path) -> Option<Self> {
        let tagged_file = read_from_path(path).ok()?;
        let tag = tagged_file.primary_tag()?;
        let picture = tag.pictures().first()?;

        Some(CoverArt {
            data: picture.data().to_vec(),
            mime_type: picture.mime_type().cloned().unwrap_or(MimeType::Jpeg),
        })
    }

    fn from_sidecar_file(path: &Path) -> Option<Self> {
        let dir = path.parent()?;

        let image_entries: Vec<_> = std::fs::read_dir(dir)
            .ok()?
            .filter_map(|e| e.ok())
            .filter(|entry| {
                let ext = entry
                    .path()
                    .extension()
                    .and_then(|e| e.to_str())
                    .map(|e| e.to_lowercase());
                matches!(ext.as_deref(), Some("jpg") | Some("jpeg") | Some("png"))
            })
            .collect();

        for keyword in SIDECAR_COVER_KEYWORDS {
            let found = image_entries
                .iter()
                .find(|entry| normalized_file_stem(&entry.path()).as_deref() == Some(*keyword));

            let Some(entry) = found else {
                continue;
            };

            let entry_path = entry.path();
            let data = std::fs::read(&entry_path).ok()?;
            let is_png = entry_path
                .extension()
                .and_then(|e| e.to_str())
                .is_some_and(|e| e.eq_ignore_ascii_case("png"));
            let mime_type = if is_png { MimeType::Png } else { MimeType::Jpeg };

            return Some(CoverArt { data, mime_type });
        }

        None
    }

    /// Save this cover art under `covers_dir`, named after the album id, and
    /// return the saved file's absolute path as a string (for `albums.image_path`).
    /// `covers_dir` is created if it doesn't exist yet.
    pub fn save(&self, covers_dir: &Path, album_id: i64) -> Result<String> {
        std::fs::create_dir_all(covers_dir)?;

        let ext = self.mime_type.ext().unwrap_or("jpg");
        let file_path = covers_dir.join(format!("{}.{}", album_id, ext));
        std::fs::write(&file_path, &self.data)?;

        Ok(file_path.to_string_lossy().into_owned())
    }
}

/// Track metadata extracted from audio file tags
#[derive(Debug, Clone)]
pub struct TrackMetadata {
    pub file_path: String,
    pub file_name: String,
    pub title: String,
    pub album: String,
    pub artist: String,
    pub album_artist: String,
    pub duration: f64,
    pub track_number: Option<u32>,
}

/// Lyrics information from external files
#[derive(Debug, Clone, Default)]
pub struct LyricsInfo {
    pub txt_lyrics: Option<String>,
    pub lrc_lyrics: Option<String>,
}

/// Errors that can occur during metadata extraction
#[derive(Error, Debug)]
pub enum MetadataError {
    #[error("Cannot parse metadata from `{path}`: {source}")]
    ParseFailed { path: String, source: LoftyError },

    #[error("Missing required field `{field}` in `{path}`")]
    MissingField { field: String, path: String },

    #[error("No primary tag found in `{path}`")]
    NoPrimaryTag { path: String },
}

impl TrackMetadata {
    /// Extract metadata from an audio file path
    pub fn from_path(path: &Path) -> Result<Self, MetadataError> {
        let file_path = path.display().to_string();
        let file_name = path
            .file_name()
            .and_then(|f| f.to_str())
            .map(|s| s.to_owned())
            .unwrap_or_default();

        // Parse audio file
        let tagged_file = read_from_path(&file_path).map_err(|e| MetadataError::ParseFailed {
            path: file_path.clone(),
            source: e,
        })?;

        let tag = tagged_file
            .primary_tag()
            .ok_or_else(|| MetadataError::NoPrimaryTag {
                path: file_path.clone(),
            })?
            .to_owned();

        let properties = tagged_file.properties();

        // Extract required fields
        let title = tag
            .title()
            .ok_or_else(|| MetadataError::MissingField {
                field: "title".to_string(),
                path: file_path.clone(),
            })?
            .to_string();

        let album = tag
            .album()
            .ok_or_else(|| MetadataError::MissingField {
                field: "album".to_string(),
                path: file_path.clone(),
            })?
            .to_string();

        let artist = tag
            .artist()
            .ok_or_else(|| MetadataError::MissingField {
                field: "artist".to_string(),
                path: file_path.clone(),
            })?
            .to_string();

        // Album artist is optional, fallback to artist
        let album_artist = tag
            .get_string(lofty::tag::ItemKey::AlbumArtist)
            .map(|s| s.to_string())
            .unwrap_or_else(|| artist.clone());

        let duration = properties.duration().as_secs_f64();
        let track_number = tag.track();

        Ok(TrackMetadata {
            file_path,
            file_name,
            title,
            album,
            artist,
            album_artist,
            duration,
            track_number,
        })
    }
}

impl LyricsInfo {
    /// Extract lyrics from external files (.txt and .lrc)
    pub fn from_path(path: &Path) -> Self {
        let mut result = LyricsInfo::default();

        // Get file stem (filename without extension)
        let file_stem = path.file_stem().and_then(|s| s.to_str()).unwrap_or("");

        let parent_path = path.parent().unwrap_or(Path::new("."));

        // Try to read .txt lyrics
        let txt_path = parent_path.join(format!("{}.txt", file_stem));
        if let Ok(content) = std::fs::read_to_string(&txt_path) {
            result.txt_lyrics = Some(content);
        }

        // Try to read .lrc lyrics
        let lrc_path = parent_path.join(format!("{}.lrc", file_stem));
        if let Ok(content) = std::fs::read_to_string(&lrc_path) {
            result.lrc_lyrics = Some(content);
        }

        result
    }
}

/// Convenience function to extract both metadata and lyrics
pub fn extract_track_info(path: &Path) -> Result<(TrackMetadata, LyricsInfo), MetadataError> {
    let metadata = TrackMetadata::from_path(path)?;
    let lyrics = LyricsInfo::from_path(path);
    Ok((metadata, lyrics))
}

/// Check if a file is an instrumental based on lyrics content
pub fn is_instrumental_lyrics(lrc_lyrics: &Option<String>) -> bool {
    match lrc_lyrics {
        Some(lyrics) => {
            // Check for instrumental tag
            let re = regex::Regex::new(r"\[au:\s*instrumental\]").unwrap();
            re.is_match(lyrics)
        }
        None => false,
    }
}

#[cfg(test)]
mod sidecar_cover_tests {
    use super::*;

    #[test]
    fn matches_plain_cover_names() {
        assert_eq!(normalized_file_stem(Path::new("cover.jpg")).as_deref(), Some("cover"));
        assert_eq!(normalized_file_stem(Path::new("Folder.PNG")).as_deref(), Some("folder"));
    }

    #[test]
    fn strips_leading_track_like_number_prefixes() {
        // "07 Front.jpg" from a scanned CD booklet set should match the "front" keyword.
        assert_eq!(normalized_file_stem(Path::new("07 Front.jpg")).as_deref(), Some("front"));
        assert_eq!(normalized_file_stem(Path::new("00. cover.jpg")).as_deref(), Some("cover"));
    }

    #[test]
    fn does_not_collapse_unrelated_booklet_pages_into_a_keyword() {
        // "00 Booklet Front.jpg" is a booklet scan, not the front cover — its
        // normalized stem is "booklet front", which matches no keyword.
        let normalized = normalized_file_stem(Path::new("00 Booklet Front.jpg"));
        assert!(!SIDECAR_COVER_KEYWORDS.contains(&normalized.as_deref().unwrap()));
    }
}
