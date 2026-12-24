/**
 * Unzip the entries matching `filter` from a ZIP container (DOCX, ODT, EPUB).
 * Filtering avoids decompressing images, fonts and other assets we never read.
 * fflate is imported lazily so it stays out of the main bundle.
 */
export async function unzipSelected(
  bytes: Uint8Array,
  filter?: (fileName: string) => boolean
): Promise<Record<string, Uint8Array>> {
  const { unzipSync } = await import("fflate");
  return unzipSync(bytes, filter ? { filter: (file) => filter(file.name) } : undefined);
}
