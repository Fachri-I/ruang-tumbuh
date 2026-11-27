/**
 * Mock API hanya aktif bila `NEXT_PUBLIC_API_MOCKING=enabled`. Nilai ini
 * di-inline Next saat build sehingga server dan klien merender hal yang sama.
 */
export const apiMockingEnabled =
  process.env.NEXT_PUBLIC_API_MOCKING === "enabled";
