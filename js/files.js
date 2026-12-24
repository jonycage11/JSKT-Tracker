// True when this device can send files through its share sheet (most phones).
export function canShareFiles(mimeType) {
  try {
    return !!navigator.canShare?.({ files: [new File(['x'], 'test', { type: mimeType })] });
  } catch { return false; }
}

// Save a file: use the phone's share sheet when it can share files, otherwise a normal download.
export async function shareOrDownload(blob, filename) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    } catch (err) {
      if (err.name === 'AbortError') return 'cancelled'; // user closed the share sheet
      // any other failure: fall through to a normal download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'downloaded';
}
