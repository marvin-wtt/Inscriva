import { describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import type { ReceiptScanResult } from '@inscriva/common/entities';
import { MAX_SCANNED_FILES, useReceiptScan } from '@/composables/receiptScan';

function setup({ enabled = true, results = [] as ReceiptScanResult[] } = {}) {
  const uploadedIds = ref<string[]>([]);
  // The total found so far, as the form would hold it.
  let amount: number | undefined;
  const scan = vi.fn((fileId: string) => {
    const result = results.shift();
    return result
      ? Promise.resolve(result)
      : Promise.reject(new Error(`nothing for ${fileId}`));
  });
  const apply = vi.fn((result: ReceiptScanResult) => {
    amount ??= result.amount;
  });
  const receiptScan = useReceiptScan({
    uploadedIds,
    enabled: () => enabled,
    needsMore: () => amount === undefined,
    scan,
    apply,
  });

  return { uploadedIds, scan, apply, ...receiptScan };
}

async function settle(scanning: { value: boolean }) {
  await nextTick();
  await vi.waitFor(() => expect(scanning.value).toBe(false));
}

describe('useReceiptScan', () => {
  it('stops after the first file once it held the total', async () => {
    const { uploadedIds, scan, scanning } = setup({
      results: [{ amount: 4780 }],
    });

    uploadedIds.value = ['a', 'b'];
    await settle(scanning);

    expect(scan).toHaveBeenCalledExactlyOnceWith('a');
  });

  it('reads further pages while the total is missing', async () => {
    const { uploadedIds, scan, apply, scanning } = setup({
      results: [{ vendor: 'Hotel' }, { amount: 31200 }],
    });

    uploadedIds.value = ['a'];
    await settle(scanning);
    uploadedIds.value = ['a', 'b', 'c'];
    await settle(scanning);

    expect(scan.mock.calls).toEqual([['a'], ['b']]);
    expect(apply).toHaveBeenLastCalledWith({ amount: 31200 });
  });

  it(`reads no more than ${MAX_SCANNED_FILES.toString()} files`, async () => {
    const { uploadedIds, scan, scanning } = setup({
      results: [{}, {}, {}, {}, {}],
    });

    uploadedIds.value = ['a', 'b', 'c', 'd', 'e'];
    await settle(scanning);

    expect(scan).toHaveBeenCalledTimes(MAX_SCANNED_FILES);
  });

  it('does not scan when disabled', async () => {
    const { uploadedIds, scan } = setup({ enabled: false });

    uploadedIds.value = ['a'];
    await nextTick();

    expect(scan).not.toHaveBeenCalled();
  });

  it('goes on to the next file after a failed scan', async () => {
    const { uploadedIds, scan, apply, scanning } = setup();

    uploadedIds.value = ['a', 'b'];
    await settle(scanning);

    expect(scan).toHaveBeenCalledTimes(2);
    expect(apply).not.toHaveBeenCalled();
  });

  it('drops a scan that finishes after a reset, and starts over', async () => {
    const uploadedIds = ref<string[]>([]);
    let finish!: (result: ReceiptScanResult) => void;
    const scan = vi
      .fn<(fileId: string) => Promise<ReceiptScanResult>>()
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
      .mockResolvedValue({});
    const apply = vi.fn();
    const { reset } = useReceiptScan({
      uploadedIds,
      enabled: () => true,
      needsMore: () => true,
      scan,
      apply,
    });

    uploadedIds.value = ['a'];
    await nextTick();
    reset();
    finish({ amount: 100 });
    await Promise.resolve();
    expect(apply).not.toHaveBeenCalled();

    uploadedIds.value = ['b'];
    await nextTick();
    expect(scan).toHaveBeenLastCalledWith('b');
  });

  it('drops a scan that finishes after a stop, without reading it again', async () => {
    const uploadedIds = ref<string[]>([]);
    let finish!: (result: ReceiptScanResult) => void;
    const scan = vi
      .fn<(fileId: string) => Promise<ReceiptScanResult>>()
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
      .mockResolvedValue({});
    const apply = vi.fn();
    const { stop } = useReceiptScan({
      uploadedIds,
      enabled: () => true,
      needsMore: () => true,
      scan,
      apply,
    });

    uploadedIds.value = ['a'];
    await nextTick();
    stop();
    finish({ amount: 100 });
    await Promise.resolve();
    expect(apply).not.toHaveBeenCalled();

    uploadedIds.value = ['a', 'b'];
    await nextTick();
    expect(scan.mock.calls).toEqual([['a'], ['b']]);
  });
});
