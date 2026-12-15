/**
 * Groups ids that are linked directly or through others (A–B, B–C → A, B, C).
 * Returns each linked id's group, keyed by one of its members; ids without a
 * link are left out.
 */
export function connectedGroups(
  links: Iterable<readonly [string, string]>,
): Map<string, string> {
  const parent = new Map<string, string>();

  const find = (id: string): string => {
    let root = id;
    while (parent.get(root) !== root) {
      root = parent.get(root)!;
    }
    // Path compression keeps later lookups flat.
    let current = id;
    while (current !== root) {
      const next = parent.get(current)!;
      parent.set(current, root);
      current = next;
    }
    return root;
  };

  for (const [a, b] of links) {
    if (!parent.has(a)) parent.set(a, a);
    if (!parent.has(b)) parent.set(b, b);
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) {
      parent.set(rootB, rootA);
    }
  }

  const groups = new Map<string, string>();
  for (const id of parent.keys()) {
    groups.set(id, find(id));
  }
  return groups;
}
