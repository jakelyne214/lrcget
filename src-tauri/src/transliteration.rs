use std::borrow::Cow;
use std::sync::LazyLock;

use lindera::dictionary::{load_embedded_dictionary, DictionaryKind};
use lindera::mode::Mode;
use lindera::segmenter::Segmenter;
use wana_kana::ConvertJapanese;

static JAPANESE_SEGMENTER: LazyLock<Segmenter> = LazyLock::new(|| {
    let dictionary = load_embedded_dictionary(DictionaryKind::UniDic)
        .expect("embedded UniDic dictionary failed to load");
    Segmenter::new(Mode::Normal, dictionary, None)
});

/// Converts Japanese text (kanji/kana) to romaji.
///
/// Unlike a naive mora-by-mora romanizer, this segments the text into real
/// words first (via UniDic) and romanizes each word's dictionary reading, so
/// output is properly word-spaced instead of one long run of letters. Long
/// vowels come out as doubled letters (e.g. "suupaa"), not macrons — the
/// convention actually used on most lyrics sites — because that's wana_kana's
/// own default `to_romaji` behavior.
pub fn japanese_to_romaji(text: &str) -> anyhow::Result<String> {
    if text.trim().is_empty() {
        return Ok(String::new());
    }

    let mut parts: Vec<String> = Vec::new();

    // Segment each whitespace-separated chunk on its own. Feeding a lyric
    // line's stylistic pauses (including the full-width "　" common in
    // Japanese lyrics) straight into the segmenter corrupts its lattice:
    // the space itself gets absorbed as a bogus "word", which then throws
    // off the part-of-speech tagging of whatever follows it (observed
    // turning 夜 "yoru" into a misread 夜 "ya"). Splitting first keeps each
    // chunk's own context intact; the chunks are rejoined with single
    // spaces either way, so the original spacing isn't lost.
    for chunk in text.split_whitespace() {
        let mut tokens = JAPANESE_SEGMENTER.segment(Cow::Borrowed(chunk))?;
        let mut chunk_parts: Vec<String> = Vec::with_capacity(tokens.len());

        for token in tokens.iter_mut() {
            let surface = token.surface.to_string();
            if surface.is_empty() {
                continue;
            }

            // UniDic's "reading" field is the LEMMA's citation reading (e.g.
            // the dictionary form 伸ばす "nobasu"), not how this specific
            // conjugated surface form actually sounds (伸ばした "nobashita")
            // — using it would romanize every conjugated verb/adjective as
            // its plain dictionary form plus a stray trailing auxiliary.
            // "phonological_surface_form" is UniDic's actual-pronunciation-
            // of-this-token field, which also already encodes irregular
            // particle pronunciations (は as "wa", へ as "e", を as "o")
            // instead of their literal kana reading. "*" means no reading at
            // all (unknown word, already-Latin text, punctuation).
            let reading = token
                .get("phonological_surface_form")
                .filter(|r| *r != "*");
            let source = reading.unwrap_or(surface.as_str());

            let romaji = source.to_romaji();
            let romaji = if !romaji.trim().is_empty() {
                romaji
            } else {
                surface
            };

            // Auxiliary verbs (助動詞, e.g. the "ta" in 伸ばし+た) and suffixes
            // (接尾辞) attach to the word before them rather than standing on
            // their own, so glue them onto the previous piece instead of
            // starting a new space-separated word — otherwise every
            // conjugated verb/adjective comes out artificially split in two
            // (e.g. "nobashi ta" instead of "nobashita").
            let is_bound_morpheme = matches!(
                token.get("part_of_speech"),
                Some("助動詞") | Some("接尾辞")
            );

            if is_bound_morpheme {
                if let Some(last) = chunk_parts.last_mut() {
                    last.push_str(&romaji);
                    continue;
                }
            }
            chunk_parts.push(romaji);
        }

        if !chunk_parts.is_empty() {
            parts.push(chunk_parts.join(" "));
        }
    }

    Ok(parts.join(" "))
}

/// Converts Chinese text (hanzi) to pinyin with tone marks (e.g. "nǐ hǎo"),
/// one syllable per character separated by spaces — the standard convention
/// for pinyin lyrics, where word-level grouping is not expected the way it
/// is for Japanese romaji.
pub fn chinese_to_pinyin(text: &str) -> String {
    use pinyin::ToPinyin;

    let mut parts: Vec<String> = Vec::new();
    // Buffers a run of consecutive non-Han characters (Latin words, digits,
    // punctuation) so e.g. an embedded English word comes out as one token
    // ("abc"), not letter-by-letter ("a b c").
    let mut pending_run = String::new();

    let flush_run = |run: &mut String, parts: &mut Vec<String>| {
        if !run.is_empty() {
            parts.push(std::mem::take(run));
        }
    };

    for ch in text.chars() {
        if ch.is_whitespace() {
            flush_run(&mut pending_run, &mut parts);
            continue;
        }

        match ch.to_pinyin() {
            Some(py) => {
                flush_run(&mut pending_run, &mut parts);
                parts.push(py.with_tone().to_string());
            }
            None => pending_run.push(ch),
        }
    }
    flush_run(&mut pending_run, &mut parts);

    parts.join(" ")
}

/// Auto-detects script and romanizes a single lyrics line: Japanese (via
/// `japanese_to_romaji`) if it contains any hiragana/katakana, Chinese (via
/// `chinese_to_pinyin`) if it contains CJK ideographs but no kana, or
/// unchanged (empty result) if it's plain Latin text with nothing to
/// transliterate — e.g. an English line in an otherwise-Japanese song.
pub fn transliterate_line(text: &str) -> anyhow::Result<String> {
    if text.trim().is_empty() {
        return Ok(String::new());
    }

    let has_kana = text.chars().any(|c| {
        matches!(c as u32, 0x3040..=0x309F | 0x30A0..=0x30FF | 0x31F0..=0x31FF)
    });
    if has_kana {
        return japanese_to_romaji(text);
    }

    let has_han = text
        .chars()
        .any(|c| matches!(c as u32, 0x4E00..=0x9FFF | 0x3400..=0x4DBF));
    if has_han {
        return Ok(chinese_to_pinyin(text));
    }

    Ok(String::new())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn japanese_to_romaji_word_spaces_and_doubles_long_vowels() {
        let result = japanese_to_romaji("今日は良い天気です").unwrap();
        assert!(!result.is_empty());
        assert!(result.contains(' '), "expected word-spaced output, got: {result}");
        assert!(
            !result.chars().any(|c| "āīūēōĀĪŪĒŌ".contains(c)),
            "expected no macrons, got: {result}"
        );
    }

    #[test]
    fn japanese_to_romaji_handles_long_vowel_mark() {
        let result = japanese_to_romaji("スーパー").unwrap();
        assert!(result.to_lowercase().contains("suupa"), "got: {result}");
    }

    #[test]
    fn japanese_to_romaji_empty_input() {
        assert_eq!(japanese_to_romaji("").unwrap(), "");
        assert_eq!(japanese_to_romaji("   ").unwrap(), "");
    }

    #[test]
    fn chinese_to_pinyin_basic() {
        let result = chinese_to_pinyin("你好");
        assert_eq!(result, "nǐ hǎo");
    }

    #[test]
    fn chinese_to_pinyin_keeps_unknown_chars() {
        let result = chinese_to_pinyin("你好 abc");
        assert!(result.contains("abc"), "got: {result}");
    }

    #[test]
    fn transliterate_line_detects_japanese_via_kana() {
        let result = transliterate_line("今日は良い天気です").unwrap();
        assert!(result.contains("kyou") || result.contains("kyo"), "got: {result}");
    }

    #[test]
    fn transliterate_line_detects_chinese_without_kana() {
        let result = transliterate_line("你好").unwrap();
        assert_eq!(result, "nǐ hǎo");
    }

    #[test]
    fn transliterate_line_leaves_plain_latin_untouched() {
        assert_eq!(transliterate_line("Hello world").unwrap(), "");
    }

    #[test]
    fn print_sample_output_for_manual_review() {
        let jp_lines = [
            "伸ばした指先　暖める笑顔",
            "吹き抜ける風の方へ",
            "窓越しに変わる　いつか見た景色から",
            "夢の続きが溢れだす",
            "一人で抱える　夜はもう来ない",
        ];
        for line in jp_lines {
            eprintln!("JP  {line}  ->  {}", japanese_to_romaji(line).unwrap());
        }

        let zh_lines = ["你好，世界！", "我爱你", "一路向北 Love"];
        for line in zh_lines {
            eprintln!("ZH  {line}  ->  {}", chinese_to_pinyin(line));
        }
    }
}
