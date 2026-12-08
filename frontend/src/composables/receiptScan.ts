import { type Ref, ref, watch } from 'vue';
import type { ReceiptScanResult } from '@inscriva/common/entities';

interface ReceiptScanOptions {
  /** Ids of the receipt files uploaded so far, in order. */
  uploadedIds: Readonly<Ref<readonly string[]>>;
  enabled: () => boolean;
  scan: (fileId: string) => Promise<ReceiptScanResult>;
  apply: (result: ReceiptScanResult) => void;
}

/**
 * Reads the first receipt file uploaded to a form, once: further pages of the
 * same receipt add nothing, and each scan spends provider quota. A failed
 * scan is not retried; the values are typed in instead.
 */
export function useReceiptScan(options: ReceiptScanOptions) {
  const scanning = ref(false);
  let attempted = false;
  // Bumped by `reset`: a scan still running for the previous form is dropped.
  let generation = 0;

  async function run(fileId: string) {
    attempted = true;
    scanning.value = true;
    const current = generation;
    try {
      const result = await options.scan(fileId);
      if (current === generation) {
        options.apply(result);
      }
    } catch {
      // Nothing read; the form stays as it is.
    } finally {
      if (current === generation) {
        scanning.value = false;
      }
    }
  }

  watch(
    () => options.uploadedIds.value[0],
    (fileId) => {
      if (fileId && !attempted && options.enabled()) {
        void run(fileId);
      }
    },
    { immediate: true },
  );

  /** For the next receipt. */
  function reset() {
    generation += 1;
    attempted = false;
    scanning.value = false;
  }

  return { scanning, reset };
}
