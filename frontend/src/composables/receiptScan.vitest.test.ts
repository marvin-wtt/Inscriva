import { describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import type { ReceiptScanResult } from '@inscriva/common/entities';
import { useReceiptScan } from '@/composables/receiptScan';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup(enabled = true) {
  const uploadedIds = ref<string[]>([]);
  const pending = deferred<ReceiptScanResult>();
  const scan = vi.fn(() => pending.promise);
  const apply = vi.fn();
  const receiptScan = useReceiptScan({
    uploadedIds,
    enabled: () => enabled,
    scan,
    apply,
  });

  return { uploadedIds, pending, scan, apply, ...receiptScan };
}

describe('useReceiptScan', () => {
  it('scans the first uploaded file once, not further pages', async () => {
    const { uploadedIds, pending, scan, apply, scanning } = setup();

    uploadedIds.value = ['a'];
    await nextTick();
    expect(scanning.value).toBe(true);

    uploadedIds.value = ['a', 'b'];
    pending.resolve({ amount: 4780 });
    await vi.waitFor(() => expect(apply).toHaveBeenCalled());

    expect(scan).toHaveBeenCalledExactlyOnceWith('a');
    expect(apply).toHaveBeenCalledWith({ amount: 4780 });
    expect(scanning.value).toBe(false);
  });

  it('does not scan when disabled', async () => {
    const { uploadedIds, scan } = setup(false);

    uploadedIds.value = ['a'];
    await nextTick();

    expect(scan).not.toHaveBeenCalled();
  });

  it('leaves the form alone when the scan fails', async () => {
    const { uploadedIds, pending, apply, scanning } = setup();

    uploadedIds.value = ['a'];
    await nextTick();
    pending.reject(new Error('quota'));
    await vi.waitFor(() => expect(scanning.value).toBe(false));

    expect(apply).not.toHaveBeenCalled();
  });

  it('drops a scan that finishes after the form was reset, and scans the next receipt', async () => {
    const { uploadedIds, pending, scan, apply, reset } = setup();

    uploadedIds.value = ['a'];
    await nextTick();
    reset();
    uploadedIds.value = [];
    await nextTick();
    pending.resolve({ amount: 100 });
    await Promise.resolve();

    expect(apply).not.toHaveBeenCalled();

    uploadedIds.value = ['b'];
    await nextTick();
    expect(scan).toHaveBeenLastCalledWith('b');
  });
});
