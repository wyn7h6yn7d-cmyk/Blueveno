import assert from "node:assert/strict";
import test from "node:test";
import { normalizePnlInput, parsePnlAmount } from "./kpi";

test("parsePnlAmount accepts comma and dot decimals", () => {
  assert.equal(parsePnlAmount("100,80"), 100.8);
  assert.equal(parsePnlAmount("100.80"), 100.8);
  assert.equal(parsePnlAmount("-45,5"), -45.5);
  assert.equal(parsePnlAmount("+120"), 120);
  assert.equal(parsePnlAmount("−40"), -40);
});

test("parsePnlAmount handles thousands grouping", () => {
  assert.equal(parsePnlAmount("1,234.50"), 1234.5);
  assert.equal(parsePnlAmount("1.234,50"), 1234.5);
  assert.equal(parsePnlAmount("1,234,567"), 1234567);
  assert.equal(parsePnlAmount("1.234.567"), 1234567);
  assert.equal(parsePnlAmount("1 234,50"), 1234.5);
  assert.equal(parsePnlAmount("€ -2 500"), -2500);
});

test("parsePnlAmount keeps legacy meaning of a single comma", () => {
  assert.equal(parsePnlAmount("1,234"), 1.234);
  assert.equal(parsePnlAmount("2R"), 2);
});

test("parsePnlAmount rejects garbage", () => {
  assert.equal(parsePnlAmount(""), null);
  assert.equal(parsePnlAmount("abc"), null);
  assert.equal(parsePnlAmount("1,23,4"), null);
  assert.equal(parsePnlAmount("1.2.3,4,5"), null);
  assert.equal(parsePnlAmount("--5"), null);
});

test("normalizePnlInput stores comma decimals without grouping", () => {
  assert.equal(normalizePnlInput("+1.234,5"), "1234,5");
  assert.equal(normalizePnlInput("-45.25"), "-45,25");
  assert.equal(normalizePnlInput("120"), "120");
  assert.equal(normalizePnlInput("x"), null);
});
