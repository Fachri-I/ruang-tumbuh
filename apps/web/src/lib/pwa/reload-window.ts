/**
 * Memuat ulang halaman setelah service worker baru mengambil kendali.
 * Dipisah agar perilaku `PwaRegistrar` dapat diuji tanpa mengganti
 * `window.location` yang tidak dapat didefinisikan ulang di jsdom.
 */
export function reloadWindow(): void {
  window.location.reload();
}
