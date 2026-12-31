/** How many rows a query finds. For tests and seeders, whose tables are small. */
export async function countRows(query: {
  all(): PromiseLike<readonly unknown[]>;
}): Promise<number> {
  return (await query.all()).length;
}
