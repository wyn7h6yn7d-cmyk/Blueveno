/**
 * PostgREST caps every response (Supabase default: 1000 rows), so an unbounded `.select()` silently
 * truncates large journals. Page through with `.range()` until a short page comes back.
 *
 * The query passed in must have a deterministic order (add `.order("id")` as the last tie-breaker).
 */
export const SUPABASE_PAGE_SIZE = 1000;

type PageError = { message?: string; code?: string } | null;
type PageResult = { data: unknown; error: PageError };

export async function fetchAllRows<T>(
  page: (from: number, to: number) => PromiseLike<PageResult>,
  options?: { pageSize?: number; maxRows?: number },
): Promise<{ data: T[] | null; error: PageError }> {
  const pageSize = options?.pageSize ?? SUPABASE_PAGE_SIZE;
  const maxRows = options?.maxRows ?? 100_000;
  const rows: T[] = [];
  for (let from = 0; from < maxRows; from += pageSize) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) return { data: null, error };
    const batch = (Array.isArray(data) ? data : []) as T[];
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return { data: rows, error: null };
}
