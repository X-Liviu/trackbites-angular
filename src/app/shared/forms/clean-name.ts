/**
 * Removes the spaces at the start and end, and leaves one space between words:
 * "  Late   lunch " → "Late lunch". The API rejects or keeps such spaces, depending on the field.
 */
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}
