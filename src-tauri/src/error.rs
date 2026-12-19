use thiserror::Error;

#[derive(Debug, Error)]
pub enum AppError {
    #[error("I/O error: {0}")]
    Io(#[from] std::io::Error),

    #[error("File is not valid UTF-8")]
    InvalidUtf8,

    #[error("Binary file detected; text editing is not supported")]
    BinaryFileDetected,

    #[error("File size ({size} bytes) exceeds maximum limit ({max} bytes)")]
    FileTooLarge { size: u64, max: u64 },

    #[error("Invalid entry name: {0}")]
    InvalidName(String),

    #[error("Path already exists: {0}")]
    AlreadyExists(String),

    #[error("Path not found: {0}")]
    NotFound(String),

    #[error("Path traversal blocked: {0}")]
    PathTraversal(String),

    #[error("Trash error: {0}")]
    TrashError(String),

    #[error("Watcher error: {0}")]
    WatcherError(String),

    #[error("Serialization error: {0}")]
    Serde(String),
}

impl From<AppError> for String {
    fn from(err: AppError) -> Self {
        err.to_string()
    }
}
