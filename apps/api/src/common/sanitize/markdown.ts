/**
 * Sanitasi Markdown deskripsi acara (D-12, S-15, BACKEND 7.2).
 *
 * Ini lapisan pertama: HTML mentah dibuang dan tujuan tautan/gambar yang
 * memakai skema selain `http`, `https`, atau `mailto` diganti `#`. Frontend
 * tetap merender dengan `rehype-sanitize` tanpa `rehype-raw` sebagai lapisan
 * kedua. Fungsi ini deterministik dan tidak menyentuh Markdown biasa (daftar,
 * tebal, tabel, tautan https).
 */

const MAX_LENGTH = 10_000;

const DANGEROUS_BLOCK_TAGS = "script|style|iframe|object|embed";

/** Blok berbahaya beserta isinya, berpasangan (case-insensitive). */
const DANGEROUS_BLOCK = new RegExp(
  `<(${DANGEROUS_BLOCK_TAGS})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`,
  "gi",
);

/**
 * Sisa tag berbahaya tanpa pasangan: buang tag pembukanya saja. Isi yang
 * tertinggal menjadi teks biasa dan tidak dapat dieksekusi.
 */
const DANGEROUS_TAG = new RegExp(`<\\/?(${DANGEROUS_BLOCK_TAGS})\\b[^>]*>`, "gi");

/** Tag HTML lain yang diawali huruf atau `/` (BACKEND 7.2 langkah 2). */
const GENERIC_HTML_TAG = /<[A-Za-z/][^>]*>/g;

const HTML_COMMENT = /<!--[\s\S]*?-->/g;

const INLINE_LINK = /(!?\[[^\]\n]*\]\()([^\n]*?)(\))/g;

const REFERENCE_DEFINITION = /^([ \t]{0,3}\[[^\]\n]+\]:[ \t]*)(.*)$/gm;

const SAFE_SCHEMES = new Set(["http", "https", "mailto"]);

const CONTROL_AND_SPACE =
  /[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g;

function fromCodePoint(value: number): string {
  return Number.isInteger(value) && value >= 0 && value <= 0x10ffff
    ? String.fromCodePoint(value)
    : "";
}

/**
 * Dekode entitas yang lazim dipakai untuk menyamarkan skema (`&#58;`,
 * `&colon;`, `&#x3a;`) dan tag (`&lt;script&gt;`). Satu putaran saja; hasil
 * dekode selalu melewati pembersihan tag lagi.
 */
function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);?/gi, (_match, hex: string) =>
      fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);?/g, (_match, decimal: string) =>
      fromCodePoint(Number.parseInt(decimal, 10)),
    )
    .replace(/&lt;?/gi, "<")
    .replace(/&gt;?/gi, ">")
    .replace(/&quot;?/gi, '"')
    .replace(/&apos;?/gi, "'")
    .replace(/&colon;?/gi, ":")
    .replace(/&sol;?/gi, "/")
    .replace(/&tab;?/gi, "\t")
    .replace(/&newline;?/gi, "\n")
    .replace(/&amp;?/gi, "&");
}

/**
 * Buang komentar HTML, blok berbahaya beserta isinya, lalu tag HTML lain.
 * Dipanggil sebelum dan sesudah dekode entitas.
 */
function stripHtml(value: string): string {
  return value
    .replace(HTML_COMMENT, "")
    .replace(DANGEROUS_BLOCK, "")
    .replace(DANGEROUS_TAG, "")
    .replace(GENERIC_HTML_TAG, "");
}

function normalizeDestination(value: string): string {
  return decodeHtmlEntities(value)
    .replace(CONTROL_AND_SPACE, "")
    .toLowerCase();
}

/**
 * Skema berbahaya (`javascript:`, `data:`, `vbscript:`) dikenali meskipun
 * disamarkan dengan spasi, huruf besar, karakter kontrol, atau entitas HTML.
 */
function isSafeDestination(value: string): boolean {
  const normalized = normalizeDestination(value);
  if (normalized.length === 0) {
    return true;
  }

  const scheme = /^([a-z][a-z0-9+.-]*):/.exec(normalized);
  if (!scheme) {
    // URL relatif atau jangkar: tidak punya skema.
    return true;
  }

  return SAFE_SCHEMES.has(scheme[1] as string);
}

function unwrapDestination(value: string): string {
  let destination = value.trim();

  if (destination.startsWith("<")) {
    destination = destination.slice(1);
  }
  if (destination.endsWith(">")) {
    destination = destination.slice(0, -1);
  }

  return destination;
}

/** Ganti tujuan tautan/gambar Markdown yang berskema berbahaya dengan `#`. */
function sanitizeMarkdownLinks(value: string): string {
  const inline = value.replace(
    INLINE_LINK,
    (match: string, head: string, destination: string, tail: string) =>
      isSafeDestination(unwrapDestination(destination))
        ? match
        : `${head}#${tail}`,
  );

  return inline.replace(
    REFERENCE_DEFINITION,
    (_match: string, head: string, destination: string) =>
      isSafeDestination(unwrapDestination(destination))
        ? _match
        : `${head}#`,
  );
}

/**
 * Membersihkan Markdown yang dikirim klien sebelum disimpan.
 *
 * @param source Markdown mentah dari permintaan.
 * @returns Markdown aman, panjang maksimum 10.000 karakter.
 */
export function sanitizeMarkdown(source: string): string {
  if (!source) {
    return "";
  }

  const normalized = source.replace(/\r\n?/g, "\n").slice(0, MAX_LENGTH);
  const withoutHtml = stripHtml(decodeHtmlEntities(stripHtml(normalized)));
  const withoutDangerousLinks = sanitizeMarkdownLinks(withoutHtml);

  return withoutDangerousLinks.slice(0, MAX_LENGTH);
}
