export type DetectedFileType =
  | 'video'
  | 'audio'
  | 'document'
  | 'image'
  | 'archive'
  | 'text'
  | 'other';

export interface DetectedFileInfo {
  extension: string;
  mimeType: string;
  fileType: DetectedFileType;
  fileLabel: string;
  fileName: string;
}

const MIME_TO_EXT: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
  'video/x-matroska': '.mkv',
  'video/x-msvideo': '.avi',
  'video/mpeg': '.mpeg',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/ogg': '.ogg',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/flac': '.flac',
  'application/pdf': '.pdf',
  'application/zip': '.zip',
  'application/x-zip-compressed': '.zip',
  'application/x-rar-compressed': '.rar',
  'application/x-7z-compressed': '.7z',
  'application/gzip': '.gz',
  'application/json': '.json',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'text/html': '.html',
};

const EXT_TO_INFO: Record<string, { mimeType: string; fileType: DetectedFileType; label: string }> = {
  '.mp4': { mimeType: 'video/mp4', fileType: 'video', label: 'Video File' },
  '.mov': { mimeType: 'video/quicktime', fileType: 'video', label: 'Video File' },
  '.webm': { mimeType: 'video/webm', fileType: 'video', label: 'Video File' },
  '.mkv': { mimeType: 'video/x-matroska', fileType: 'video', label: 'Video File' },
  '.avi': { mimeType: 'video/x-msvideo', fileType: 'video', label: 'Video File' },
  '.mpeg': { mimeType: 'video/mpeg', fileType: 'video', label: 'Video File' },
  '.m4v': { mimeType: 'video/mp4', fileType: 'video', label: 'Video File' },
  '.mp3': { mimeType: 'audio/mpeg', fileType: 'audio', label: 'Song / Audio File' },
  '.wav': { mimeType: 'audio/wav', fileType: 'audio', label: 'Song / Audio File' },
  '.m4a': { mimeType: 'audio/mp4', fileType: 'audio', label: 'Song / Audio File' },
  '.ogg': { mimeType: 'audio/ogg', fileType: 'audio', label: 'Song / Audio File' },
  '.aac': { mimeType: 'audio/aac', fileType: 'audio', label: 'Song / Audio File' },
  '.flac': { mimeType: 'audio/flac', fileType: 'audio', label: 'Song / Audio File' },
  '.pdf': { mimeType: 'application/pdf', fileType: 'document', label: 'PDF Document' },
  '.doc': { mimeType: 'application/msword', fileType: 'document', label: 'Word Document' },
  '.docx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    fileType: 'document',
    label: 'Word Document',
  },
  '.xls': { mimeType: 'application/vnd.ms-excel', fileType: 'document', label: 'Spreadsheet' },
  '.xlsx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    fileType: 'document',
    label: 'Spreadsheet',
  },
  '.ppt': { mimeType: 'application/vnd.ms-powerpoint', fileType: 'document', label: 'Presentation' },
  '.pptx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    fileType: 'document',
    label: 'Presentation',
  },
  '.jpg': { mimeType: 'image/jpeg', fileType: 'image', label: 'Image File' },
  '.jpeg': { mimeType: 'image/jpeg', fileType: 'image', label: 'Image File' },
  '.png': { mimeType: 'image/png', fileType: 'image', label: 'Image File' },
  '.webp': { mimeType: 'image/webp', fileType: 'image', label: 'Image File' },
  '.gif': { mimeType: 'image/gif', fileType: 'image', label: 'Animated Image' },
  '.svg': { mimeType: 'image/svg+xml', fileType: 'image', label: 'Vector Image' },
  '.zip': { mimeType: 'application/zip', fileType: 'archive', label: 'ZIP Archive' },
  '.rar': { mimeType: 'application/x-rar-compressed', fileType: 'archive', label: 'RAR Archive' },
  '.7z': { mimeType: 'application/x-7z-compressed', fileType: 'archive', label: '7z Archive' },
  '.gz': { mimeType: 'application/gzip', fileType: 'archive', label: 'GZIP Archive' },
  '.json': { mimeType: 'application/json', fileType: 'text', label: 'JSON Data' },
  '.csv': { mimeType: 'text/csv', fileType: 'text', label: 'CSV Data' },
  '.txt': { mimeType: 'text/plain', fileType: 'text', label: 'Text File' },
  '.html': { mimeType: 'text/html', fileType: 'text', label: 'HTML File' },
};

function matchesBytes(buf: Uint8Array, seq: number[], offset = 0): boolean {
  if (buf.length < offset + seq.length) return false;
  for (let i = 0; i < seq.length; i++) {
    if (buf[offset + i] !== seq[i]) return false;
  }
  return true;
}

export function detectFromMagicBytes(head: Uint8Array): string | null {
  if (!head || head.length < 4) return null;
  if (matchesBytes(head, [0x25, 0x50, 0x44, 0x46])) return '.pdf'; // %PDF
  if (matchesBytes(head, [0x89, 0x50, 0x4e, 0x47])) return '.png'; // PNG
  if (matchesBytes(head, [0xff, 0xd8, 0xff])) return '.jpg'; // JPEG
  if (matchesBytes(head, [0x47, 0x49, 0x46, 0x38])) return '.gif'; // GIF8
  if (matchesBytes(head, [0x49, 0x44, 0x33])) return '.mp3'; // ID3
  if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0) return '.mp3'; // MPEG audio frame
  if (matchesBytes(head, [0x50, 0x4b, 0x03, 0x04])) return '.zip'; // ZIP/DOCX/XLSX
  if (matchesBytes(head, [0x52, 0x61, 0x72, 0x21])) return '.rar'; // RAR!
  if (matchesBytes(head, [0x1a, 0x45, 0xdf, 0xa3])) return '.webm'; // WebM/MKV
  if (matchesBytes(head, [0x4f, 0x67, 0x67, 0x53])) return '.ogg'; // OggS
  if (matchesBytes(head, [0x66, 0x4c, 0x61, 0x43])) return '.flac'; // fLaC
  if (
    matchesBytes(head, [0x52, 0x49, 0x46, 0x46]) &&
    matchesBytes(head, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return '.webp';
  }
  if (
    matchesBytes(head, [0x52, 0x49, 0x46, 0x46]) &&
    matchesBytes(head, [0x57, 0x41, 0x56, 0x45], 8)
  ) {
    return '.wav';
  }
  if (matchesBytes(head, [0x66, 0x74, 0x79, 0x70], 4)) {
    const brand = String.fromCharCode(
      head[8] ?? 0,
      head[9] ?? 0,
      head[10] ?? 0,
      head[11] ?? 0
    ).toLowerCase();
    if (brand.startsWith('qt')) return '.mov';
    if (brand.startsWith('m4a')) return '.m4a';
    return '.mp4';
  }
  return null;
}

function extractFilenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const utfMatch = /filename\*=UTF-8''([^;\s]+)/i.exec(header);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1]).replace(/["']/g, '');
    } catch {
      return utfMatch[1];
    }
  }
  const simpleMatch = /filename="?([^";]+)"?/i.exec(header);
  return simpleMatch?.[1]?.trim() || null;
}

function extractExtFromName(name: string | null): string | null {
  if (!name) return null;
  const clean = name.split('?')[0].split('#')[0].trim();
  const base = clean.split('/').pop() || clean;
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return null;
  const ext = base.slice(dot).toLowerCase();
  if (!/^\.[a-z0-9]{1,8}$/.test(ext)) return null;
  return ext;
}

export function detectFileInfo(params: {
  url: string;
  contentTypeHeader?: string | null;
  contentDispositionHeader?: string | null;
  magicBytes?: Uint8Array | null;
  customFileName?: string | null;
  fallbackMime?: string | null;
}): DetectedFileInfo {
  const dispName = extractFilenameFromDisposition(params.contentDispositionHeader ?? null);
  let urlBaseName: string | null = null;
  try {
    const u = new URL(params.url);
    urlBaseName = decodeURIComponent(u.pathname.split('/').pop() || '') || null;
  } catch {
    urlBaseName = null;
  }

  const rawMime = (params.contentTypeHeader || '').split(';')[0].trim().toLowerCase();
  const fallbackMime = (params.fallbackMime || '').trim().toLowerCase();

  const magicExt = params.magicBytes ? detectFromMagicBytes(params.magicBytes) : null;
  const dispExt = extractExtFromName(dispName);
  const urlExt = extractExtFromName(urlBaseName);
  const mimeExt =
    rawMime && rawMime !== 'application/octet-stream' ? MIME_TO_EXT[rawMime] || null : null;
  const fallbackExt = fallbackMime ? MIME_TO_EXT[fallbackMime] || null : null;

  // Prefer specific office extensions (.docx/.xlsx) over generic ZIP magic bytes
  let extension = magicExt || dispExt || mimeExt || urlExt || fallbackExt || '.bin';
  if (magicExt === '.zip' && dispExt && ['.docx', '.xlsx', '.pptx', '.epub'].includes(dispExt)) {
    extension = dispExt;
  } else if (magicExt === '.zip' && urlExt && ['.docx', '.xlsx', '.pptx', '.epub'].includes(urlExt)) {
    extension = urlExt;
  }

  const known = EXT_TO_INFO[extension];
  const fileType: DetectedFileType =
    known?.fileType ??
    (rawMime.startsWith('video/')
      ? 'video'
      : rawMime.startsWith('audio/')
        ? 'audio'
        : rawMime.startsWith('image/')
          ? 'image'
          : rawMime.startsWith('text/')
            ? 'text'
            : 'other');

  const mimeType =
    known?.mimeType || (rawMime && rawMime !== 'application/octet-stream' ? rawMime : 'application/octet-stream');
  const fileLabel = known?.label || 'File';

  let fileName = (params.customFileName || dispName || urlBaseName || `file${extension}`).trim();
  fileName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!extractExtFromName(fileName)) {
    fileName = `${fileName}${extension}`;
  }

  return { extension, mimeType, fileType, fileLabel, fileName };
}
