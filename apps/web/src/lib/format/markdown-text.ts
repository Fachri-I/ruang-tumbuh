/**
 * Mengubah Markdown menjadi teks biasa untuk `<meta name="description">`
 * (FRONTEND 10.2: 160 karakter pertama tanpa Markdown). HTML mentah dibuang,
 * penanda Markdown dihapus, dan spasi dirapikan.
 */
export function toPlainText(markdown: string, maxLength = 160): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*+]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/[*_~]{1,3}/g, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return text.length > maxLength ? text.slice(0, maxLength).trimEnd() : text;
}
