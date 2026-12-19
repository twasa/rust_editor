use crate::models::FormatResult;

pub fn validate_and_format(format: &str, content: &str) -> FormatResult {
    match format.to_ascii_lowercase().as_str() {
        "json" => format_json(content),
        "yaml" | "yml" => format_yaml(content),
        "toml" => format_toml(content),
        _ => FormatResult {
            valid: true,
            formatted: None,
            parsed_json: None,
            error_message: None,
            error_line: None,
            error_column: None,
        },
    }
}

fn format_json(content: &str) -> FormatResult {
    match serde_json::from_str::<serde_json::Value>(content) {
        Ok(val) => {
            let formatted = serde_json::to_string_pretty(&val).ok();
            FormatResult {
                valid: true,
                formatted,
                parsed_json: Some(val),
                error_message: None,
                error_line: None,
                error_column: None,
            }
        }
        Err(err) => FormatResult {
            valid: false,
            formatted: None,
            parsed_json: None,
            error_message: Some(err.to_string()),
            error_line: Some(err.line()),
            error_column: Some(err.column()),
        },
    }
}

fn format_yaml(content: &str) -> FormatResult {
    match serde_yaml_ng::from_str::<serde_json::Value>(content) {
        Ok(val) => {
            let formatted = serde_yaml_ng::to_string(&val).ok();
            FormatResult {
                valid: true,
                formatted,
                parsed_json: Some(val),
                error_message: None,
                error_line: None,
                error_column: None,
            }
        }
        Err(err) => {
            let loc = err.location();
            FormatResult {
                valid: false,
                formatted: None,
                parsed_json: None,
                error_message: Some(err.to_string()),
                error_line: loc.as_ref().map(|l| l.line()),
                error_column: loc.as_ref().map(|l| l.column()),
            }
        }
    }
}

fn format_toml(content: &str) -> FormatResult {
    match toml::from_str::<toml::Value>(content) {
        Ok(val) => {
            let formatted = toml::to_string_pretty(&val).ok();
            let parsed_json = serde_json::to_value(&val).ok();
            FormatResult {
                valid: true,
                formatted,
                parsed_json,
                error_message: None,
                error_line: None,
                error_column: None,
            }
        }
        Err(err) => {
            let (line, col) = err
                .span()
                .map(|span| offset_to_line_col(content, span.start))
                .unwrap_or((None, None));
            FormatResult {
                valid: false,
                formatted: None,
                parsed_json: None,
                error_message: Some(err.message().to_string()),
                error_line: line,
                error_column: col,
            }
        }
    }
}

fn offset_to_line_col(content: &str, offset: usize) -> (Option<usize>, Option<usize>) {
    let clamped = offset.min(content.len());
    let prefix = &content[..clamped];
    let line = prefix.bytes().filter(|&b| b == b'\n').count() + 1;
    let col = prefix
        .rsplit('\n')
        .next()
        .map(|s| s.chars().count() + 1)
        .unwrap_or(1);
    (Some(line), Some(col))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn json_valid_and_invalid() {
        let ok = validate_and_format("json", r#"{"a":1,"b":[true,"中文"]}"#);
        assert!(ok.valid);
        assert!(ok.formatted.unwrap().contains('\n'));
        assert!(ok.parsed_json.is_some());

        let bad = validate_and_format("json", "{\n  \"a\": \n}");
        assert!(!bad.valid);
        assert_eq!(bad.error_line, Some(3));
        assert!(bad.error_message.is_some());
    }

    #[test]
    fn yaml_valid_and_invalid() {
        let ok = validate_and_format("yaml", "name: rust-editor\nfeatures:\n  - preview\n");
        assert!(ok.valid);
        assert_eq!(ok.parsed_json.unwrap()["name"], "rust-editor");

        let bad = validate_and_format("yml", "a: [1, 2\nb: 3");
        assert!(!bad.valid);
        assert!(bad.error_message.is_some());
    }

    #[test]
    fn toml_valid_and_invalid() {
        let ok = validate_and_format(
            "toml",
            "[package]\nname = \"rust-editor\"\nversion = \"0.1.0\"\n",
        );
        assert!(ok.valid);
        assert_eq!(ok.parsed_json.unwrap()["package"]["name"], "rust-editor");

        let bad = validate_and_format("toml", "[package]\nname = ");
        assert!(!bad.valid);
        assert_eq!(bad.error_line, Some(2));
    }
}
