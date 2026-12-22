import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { API_URL, ApiError, getAccessToken } from './api';
import type { PresignedUpload } from './types';

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  m4v: 'video/x-m4v',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  txt: 'text/plain',
  md: 'text/markdown',
  zip: 'application/zip',
  ipynb: 'application/x-ipynb+json',
  py: 'text/x-python',
  java: 'text/x-java',
};

function mimeFor(name: string, reported?: string | null): string {
  if (reported && /^[\w.+-]+\/[\w.+-]+$/.test(reported)) {
    return reported;
  }
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXTENSION[extension] ?? 'application/octet-stream';
}

export interface UploadedFile {
  key: string;
  /** Public URL for public uploads (thumbnails, intro videos); null for private files. */
  fileUrl: string | null;
  name: string;
  contentType: string;
}

/**
 * Lets the user pick a file, asks the API for a presigned upload URL and sends the file straight to
 * storage (S3, or RustFS locally). Returns null when the user cancels.
 */
export async function pickAndUpload(
  presign: (file: { fileName: string; contentType: string }) => Promise<PresignedUpload>,
  accept: string | string[] = '*/*',
): Promise<UploadedFile | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: accept, copyToCacheDirectory: true, multiple: false });
  if (picked.canceled || !picked.assets?.length) {
    return null;
  }
  const asset = picked.assets[0];
  const contentType = mimeFor(asset.name, asset.mimeType);
  const upload = await presign({ fileName: asset.name, contentType });
  const body: Blob = Platform.OS === 'web' && asset.file ? asset.file : await (await fetch(asset.uri)).blob();
  let response: Response;
  try {
    response = await fetch(upload.uploadUrl, {
      method: upload.method || 'PUT',
      headers: { 'Content-Type': contentType, ...(upload.headers ?? {}) },
      body,
    });
  } catch {
    throw new ApiError(0, "Couldn't reach file storage. Check your connection and try again.");
  }
  if (!response.ok) {
    throw new ApiError(response.status, `Upload failed (${response.status})`);
  }
  return { key: upload.key, fileUrl: upload.fileUrl, name: asset.name, contentType };
}

/** Opens a link or a presigned download in the in-app browser (a new tab on the web). */
export async function openUrl(url: string): Promise<void> {
  if (Platform.OS === 'web') {
    window.open(url, '_blank', 'noopener');
    return;
  }
  await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });
}

/** Downloads an authenticated API file (e.g. a certificate PDF) and opens the share sheet / saves it. */
export async function downloadApiFile(path: string, fileName: string, mimeType: string): Promise<void> {
  const token = await getAccessToken();
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const url = `${API_URL}${path}`;
  if (Platform.OS === 'web') {
    const response = await fetch(url, { headers });
    if (!response.ok) {
      throw new ApiError(response.status, `Download failed (${response.status})`);
    }
    const objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
    return;
  }
  const file = await File.downloadFileAsync(url, new File(Paths.cache, fileName), { headers, idempotent: true });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType,
      dialogTitle: fileName,
      UTI: mimeType === 'application/pdf' ? 'com.adobe.pdf' : undefined,
    });
  } else {
    await WebBrowser.openBrowserAsync(file.uri);
  }
}
