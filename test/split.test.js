import { test } from "node:test";
import assert from "node:assert/strict";
import { computeSplit, stroopsToXlm, xlmToStroops } from "../src/split.js";

const A = "G" + "A".repeat(55);
const B = "G" + "B".repeat(55);
const C = "G" + "C".repeat(55);

test("xlm <-> stroops round trip", () => {
  assert.equal(xlmToStroops("10"), 100_000_000n);
  assert.equal(xlmToStroops("0.0000001"), 1n);
  assert.equal(stroopsToXlm(1n), "0.0000001");
  assert.equal(stroopsToXlm(xlmToStroops("3.25")), "3.25");
  assert.throws(() => xlmToStroops("1.12345678"));
  assert.throws(() => xlmToStroops("-5"));
});

test("80/10/10 split of 10 XLM", () => {
  const parts = computeSplit(xlmToStroops("10"), [
    { label: "Creator", address: A, bps: 8000 },
    { label: "Platform", address: B, bps: 1000 },
    { label: "Collaborator", address: C, bps: 1000 },
  ]);
  assert.deepEqual(parts.map((p) => p.xlm), ["8", "1", "1"]);
});

test("rounding remainder goes to creator, parts sum to total", () => {
  const total = xlmToStroops("0.0000010"); // 10 stroops
  const parts = computeSplit(total, [
    { label: "Creator", address: A, bps: 3333 },
    { label: "Platform", address: B, bps: 3333 },
    { label: "Collaborator", address: C, bps: 3334 },
  ]);
  assert.equal(parts.reduce((a, p) => a + p.stroops, 0n), total);
  assert.equal(parts[0].stroops, 4n);
});

test("rejects bad percentages and addresses", () => {
  assert.throws(() =>
    computeSplit(100n, [{ label: "Creator", address: A, bps: 9000 }]),
  );
  assert.throws(() =>
    computeSplit(100n, [{ label: "Creator", address: "nope", bps: 10000 }]),
  );
  assert.throws(() => computeSplit(0n, [{ label: "Creator", address: A, bps: 10000 }]));
});

test("zero-percent recipients are dropped", () => {
  const parts = computeSplit(xlmToStroops("5"), [
    { label: "Creator", address: A, bps: 9000 },
    { label: "Platform", address: B, bps: 1000 },
    { label: "Collaborator", address: C, bps: 0 },
  ]);
  assert.equal(parts.length, 2);
});
