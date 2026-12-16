import assert from "node:assert/strict";
import test from "node:test";
import { fetchAllRows } from "./fetch-all-rows";

test("fetchAllRows pages until a short page", async () => {
  const source = Array.from({ length: 2503 }, (_, i) => i);
  const calls: Array<[number, number]> = [];
  const result = await fetchAllRows<number>(async (from, to) => {
    calls.push([from, to]);
    return { data: source.slice(from, to + 1), error: null };
  });
  assert.equal(result.error, null);
  assert.deepEqual(result.data, source);
  assert.deepEqual(calls, [
    [0, 999],
    [1000, 1999],
    [2000, 2999],
  ]);
});

test("fetchAllRows returns the error of a failing page", async () => {
  const result = await fetchAllRows<number>(async (from) =>
    from === 0 ? { data: Array(1000).fill(1), error: null } : { data: null, error: { message: "boom" } },
  );
  assert.equal(result.data, null);
  assert.equal(result.error?.message, "boom");
});
