import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { API_URL, ApiError, getAccessToken } from './api';
import { expectToLeave } from './leaving';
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
  /** Public URL for public uploads (thumbnails, intro videos, photos); null for private files. */
  fileUrl: string | null;
  name: string;
  contentType: string;
}

export interface FileToUpload {
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

type Progress = (percent: number) => void;

/** On the web, XMLHttpRequest is the only way to follow how much of the body has been sent. */
function sendInBrowser(url: string, method: string, headers: Record<string, string>, body: Blob, onProgress?: Progress): Promise<number> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(method, url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded * 100) / e.total));
    request.onload = () => resolve(request.status);
    request.onerror = () => reject(new Error('network'));
    request.send(body);
  });
}

/**
 * Lets the user pick a file, asks the API for a presigned upload URL and sends the file straight to
 * storage (S3, or RustFS locally). Returns null when the user cancels.
 */
export async function pickAndUpload(
  presign: (file: FileToUpload) => Promise<PresignedUpload>,
  accept: string | string[] = '*/*',
  onProgress?: Progress,
): Promise<UploadedFile | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: accept, copyToCacheDirectory: true, multiple: false });
  if (picked.canceled || !picked.assets?.length) {
    return null;
  }
  const asset = picked.assets[0];
  const contentType = mimeFor(asset.name, asset.mimeType);
  const local = Platform.OS === 'web' ? null : new File(asset.uri);
  const sizeBytes = asset.size ?? asset.file?.size ?? local?.size ?? 0;
  if (!sizeBytes) {
    throw new ApiError(400, 'This file is empty');
  }
  const upload = await presign({ fileName: asset.name.slice(-200), contentType, sizeBytes });
  const headers = { 'Content-Type': contentType, ...(upload.headers ?? {}) };
  let status: number;
  try {
    if (local) {
      // Streams from disk, so a long lecture video never has to fit in memory.
      const result = await local.upload(upload.uploadUrl, {
        httpMethod: 'PUT',
        headers,
        sessionType: 'foreground',
        onProgress: (p) => p.totalBytes > 0 && onProgress?.(Math.round((p.bytesSent * 100) / p.totalBytes)),
      });
      status = result.status;
    } else {
      const body: Blob = asset.file ?? (await (await fetch(asset.uri)).blob());
      status = await sendInBrowser(upload.uploadUrl, upload.method || 'PUT', headers, body, onProgress);
    }
  } catch {
    throw new ApiError(0, "Couldn't reach file storage. Check your connection and try again.");
  } finally {
    try {
      local?.delete(); // the picker's copy in the cache folder
    } catch {
      // the system clears the cache folder anyway
    }
  }
  if (status < 200 || status >= 300) {
    throw new ApiError(status, `Upload failed (${status})`);
  }
  return { key: upload.key, fileUrl: upload.fileUrl, name: asset.name, contentType };
}

/** Opens a link in the in-app browser (a new tab on the web). */
export async function openUrl(url: string): Promise<void> {
  if (!/^https?:\/\//i.test(url)) {
    throw new ApiError(400, "This link can't be opened");
  }
  expectToLeave();
  if (Platform.OS === 'web') {
    window.open(url, '_blank', 'noopener');
    return;
  }
  await WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });
}

/**
 * Opens a link that must be fetched first (a presigned download). Browsers only allow a new tab during the tap itself,
 * so on the web the tab opens at once and gets its address when it arrives.
 */
export async function openFetchedUrl(fetchUrl: () => Promise<{ url: string }>): Promise<void> {
  if (Platform.OS !== 'web') {
    await openUrl((await fetchUrl()).url);
    return;
  }
  expectToLeave();
  const tab = window.open('', '_blank');
  try {
    const { url } = await fetchUrl();
    if (tab) {
      tab.opener = null;
      tab.location.replace(url);
    } else {
      window.location.assign(url);
    }
  } catch (error) {
    tab?.close();
    throw error;
  }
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
