/**
 * Perbandingan dalam (D-11 opsi A). Dipakai A-27 untuk membedakan "skema
 * form dikirim ulang persis sama" dari "skema benar-benar berubah", sehingga
 * pengiriman ulang tidak memicu `FORM_LOCKED` (BACKEND 6.4).
 */
export function isDeepEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) {
    return true;
  }

  if (
    typeof left !== "object" ||
    typeof right !== "object" ||
    left === null ||
    right === null
  ) {
    return false;
  }

  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right)) {
      return false;
    }

    if (left.length !== right.length) {
      return false;
    }

    return left.every((item, index) => isDeepEqual(item, right[index]));
  }

  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const leftKeys = Object.keys(leftRecord);

  if (leftKeys.length !== Object.keys(rightRecord).length) {
    return false;
  }

  return leftKeys.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(rightRecord, key) &&
      isDeepEqual(leftRecord[key], rightRecord[key]),
  );
}
