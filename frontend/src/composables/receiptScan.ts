import { type Ref, ref, watch } from 'vue';
import type { ReceiptScanResult } from '@inscriva/common/entities';

/** Each scan spends provider quota; a receipt longer than this is typed. */
export const MAX_SCANNED_FILES = 3;

interface ReceiptScanOptions {
  /** Ids of the receipt files uploaded so far, in order. */
  uploadedIds: Readonly<Ref<readonly string[]>>;
  enabled: () => boolean;
  /** Whether the form still lacks what a further page could hold. */
  needsMore: () => boolean;
  scan: (fileId: string) => Promise<ReceiptScanResult>;
  apply: (result: ReceiptScanResult) => void;
}

/**
 * Reads a form's receipt files in order, one at a time: the first always,
 * the next ones only while `needsMore` — a long invoice photographed page by
 * page has its total on the last. A failed scan is not retried.
 */
export function useReceiptScan(options: ReceiptScanOptions) {
  const scanning = ref(false);
  let scanned = new Set<string>();
  // Bumped by `reset`: a scan still running for the previous form is dropped.
  let generation = 0;

  function nextFileId(): string | undefined {
    if (scanned.size >= MAX_SCANNED_FILES || !options.enabled()) {
      return undefined;
    }
    if (scanned.size > 0 && !options.needsMore()) {
      return undefined;
    }
    return options.uploadedIds.value.find((id) => !scanned.has(id));
  }

  async function scanNext() {
    if (scanning.value) {
      return;
    }
    const current = generation;
    let fileId = nextFileId();
    while (fileId !== undefined && current === generation) {
      scanned.add(fileId);
      scanning.value = true;
      try {
        const result = await options.scan(fileId);
        if (current === generation) {
          options.apply(result);
        }
      } catch {
        // Nothing read; the form stays as it is.
      }
      fileId = current === generation ? nextFileId() : undefined;
    }
    if (current === generation) {
      scanning.value = false;
    }
  }

  watch(
    () => options.uploadedIds.value.join(),
    () => void scanNext(),
    { immediate: true },
  );

  /** For the next receipt. */
  function reset() {
    stop();
    scanned = new Set();
  }

  /** Drops a running scan's result; files already read stay read. */
  function stop() {
    generation += 1;
    scanning.value = false;
  }

  return { scanning, stop, reset };
}
