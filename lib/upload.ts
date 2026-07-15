// Shared upload rules used by both the client (UploadZone) and the server
// (the /api/generate route). The server is the authoritative check — client
// validation is only for UX and can be bypassed.

export const ACCEPTED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const ACCEPTED_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
] as const;

// File-picker accept attribute.
export const ACCEPT_ATTR = ACCEPTED_EXTENSIONS.join(",");

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per image
export const MAX_FILE_SIZE_LABEL = "10 MB";

function hasAcceptedExtension(name: string): boolean {
  const lower = name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Validate a single uploaded image. Accepts a file whose MIME type is in the
 * allowlist, OR (when the browser/client reports an empty or unusual type) whose
 * filename has an accepted extension. Returns an error string, or null if valid.
 */
export function validateImageFile(file: File): string | null {
  const typeOk = (ACCEPTED_MIME_TYPES as readonly string[]).includes(file.type);
  const extOk = hasAcceptedExtension(file.name);

  if (!typeOk && !extOk) {
    return "Use a .jpg, .jpeg, .png or .webp image.";
  }
  if (file.size === 0) {
    return "The file appears to be empty.";
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `Image is too large (max ${MAX_FILE_SIZE_LABEL}).`;
  }
  return null;
}
