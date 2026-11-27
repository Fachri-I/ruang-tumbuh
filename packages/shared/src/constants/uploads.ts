export const UPLOAD_LIMITS = {
  POSTER: {
    MAX_SIZE_BYTES: 2 * 1024 * 1024, // 2 MB
    ALLOWED_MIMES: ["image/jpeg", "image/png", "image/webp"] as const,
    ALLOWED_EXTENSIONS: [".jpg", ".jpeg", ".png", ".webp"] as const,
  },
  VERIFICATION_DOCUMENT: {
    MAX_SIZE_BYTES: 5 * 1024 * 1024, // 5 MB (5,242,880 bytes)
    MIN_FILES: 1,
    MAX_FILES: 5,
    ALLOWED_MIMES: ["application/pdf", "image/jpeg", "image/png"] as const,
    ALLOWED_EXTENSIONS: [".pdf", ".jpg", ".jpeg", ".png"] as const,
  },
} as const;
