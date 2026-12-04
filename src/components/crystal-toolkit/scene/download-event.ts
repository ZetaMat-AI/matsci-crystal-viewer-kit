/**
 * Lightweight download event bus with optional per-viewer targetId filtering.
 */

import { ExportType } from './constants';

export interface DownloadRequestEvent {
  filename: string;
  filetype: ExportType;
  targetId?: string;
}

export interface Subscription {
  unsubscribe: () => void;
}

interface ListenerEntry {
  cb: (event: DownloadRequestEvent) => void;
  targetId?: string;
}

const listeners = new Set<ListenerEntry>();

export function triggerDownloadRequest(downloadRequest: DownloadRequestEvent) {
  listeners.forEach((entry) => {
    if (downloadRequest.targetId && entry.targetId && entry.targetId !== downloadRequest.targetId) {
      return;
    }
    entry.cb(downloadRequest);
  });
}

export function subscribe(
  cb: (event: DownloadRequestEvent) => void,
  targetId?: string
): Subscription {
  const entry: ListenerEntry = { cb, targetId };
  listeners.add(entry);
  return {
    unsubscribe: () => {
      listeners.delete(entry);
    },
  };
}
