import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { findCoins, keywordAnswer, runTool, toolSpecs } from "../app/lib/query.ts";

const snapshot = JSON.parse(readFileSync(new URL("../public/data/demo.json", import.meta.url)));
const residual = JSON.parse(readFileSync(new URL("../public/data/demo-360.json", import.meta.url))).residual;
const ctx = {snapshot, days: 360, residual: async () => residual};

test("every tool has a JSON schema", () => {
  for (const spec of toolSpecs) assert.equal(spec.function.parameters.type, "object");
});

test("symbol search prefers the exact ticker", () => {
  assert.equal(findCoins(snapshot, "sol")[0].symbol, "SOL");
  assert.equal(findCoins(snapshot, "$ETH")[0].symbol, "ETH");
});

test("asset profile returns peers and links", async () => {
  const {data, links} = await runTool(ctx, "asset_profile", {asset: "SOL"});
  assert.equal(data.symbol, "SOL");
  assert.equal(data.peers.length, 6);
  assert.equal(links[0].kind, "coin");
});

test("unknown inputs return errors, not exceptions", async () => {
  assert.ok((await runTool(ctx, "asset_profile", {asset: "NOPE123"})).data.error);
  assert.ok((await runTool(ctx, "category_verdict", {category: "zzz"})).data.error);
  assert.ok((await runTool(ctx, "no_such_tool", {})).data.error);
});

test("portfolio tool counts identical holdings as one bet", async () => {
  const {data} = await runTool(ctx, "portfolio_overlap", {holdings: [{asset: "SOL"}, {asset: "SOL"}]});
  assert.equal(data.holdings.length, 1);
  assert.ok(Math.abs(data.effectiveIndependentBets - 1) < 1e-6);
});

test("keyword router handles assets, categories and advice requests", async () => {
  assert.match((await keywordAnswer(ctx, "What behaves like SOL?")).answer, /SOL/);
  assert.match((await keywordAnswer(ctx, "Is Memes a real sector?")).answer, /Memes/);
  assert.match((await keywordAnswer(ctx, "should I buy ETH")).answer, /does not recommend/);
});

test("category verdict carries largest members", async () => {
  const {data} = await runTool(ctx, "category_verdict", {category: "Memes"});
  assert.ok(Array.isArray(data.largestMembers) && data.largestMembers.length > 0);
  assert.ok("description" in data);
});
