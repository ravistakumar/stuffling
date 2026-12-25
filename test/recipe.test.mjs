import test from "node:test";
import assert from "node:assert/strict";
import { parseRecipe, RecipeError, SHAPES, EYES, MOUTHS } from "../src/core/recipe.js";
import { FLAT, PATCHES } from "../src/core/shapes.js";
import { build, colorName, judge } from "../src/core/report.js";
import { bookPages, patternPages } from "../src/core/sheets.js";
import { chatPrompt, changePrompt, fixPrompt, EXAMPLE, GUIDE } from "../src/core/prompt.js";

const body = { name: "body", shape: "ball", size: [14, 14] }, part = { name: "bit", shape: "tube", size: [4, 5], on: "body", at: [60, 0] };
test("finds the recipe inside a chatty answer, and the example in the guide can be sewn", () => {
  assert.match(parseRecipe(`Sure! Here it is:\n\`\`\`json\n${EXAMPLE}\n\`\`\`\nEnjoy!`).name, /Edna/); assert.deepEqual(judge(parseRecipe(EXAMPLE)).problems, []);
});
test("reading a recipe twice changes nothing", () => { const r = parseRecipe(EXAMPLE); assert.deepEqual(parseRecipe(JSON.parse(JSON.stringify(r))), r); });
test("everything the guide names can be used", () => {
  for (const shape of SHAPES) if (!["tube", "cone", "flat"].includes(shape)) assert.ok(build(parseRecipe({ parts: [{ ...body, shape }] })).made, shape);
  for (const shape of ["tube", "cone"]) assert.ok(build(parseRecipe({ parts: [body, { ...part, shape }] })).made);
  for (const outline of FLAT) { assert.match(GUIDE, new RegExp(outline)); assert.ok(build(parseRecipe({ parts: [body, { ...part, shape: "flat", outline, size: [6, 7] }] })).made, outline); }
  for (const style of EYES) assert.ok(build(parseRecipe({ parts: [body], face: { on: "body", eyes: { style } } })).made); for (const style of MOUTHS) assert.ok(build(parseRecipe({ parts: [body], face: { on: "body", mouth: { style, at: [0, -5] } } })).made);
  for (const shape of PATCHES) assert.ok(build(parseRecipe({ parts: [body], patches: [{ name: "p", on: "body", shape, size: [4, 4] }] })).made);
});
test("mistakes are explained, never crash", () => {
  for (const bad of ["", "hello", "{", '{"parts":', null, undefined, 7, [], {}, { parts: [] }, { parts: "x" }, { parts: [null] }, { parts: [{ ...body, shape: "blob" }] }, { parts: Array(41).fill(body) }, { parts: [part] }, { parts: [body, { ...part, on: "nobody" }] }, { parts: [body, { ...part, on: "bit" }] }, { parts: [body, { ...part, repeat: { count: 1e9 } }] }, { parts: [body], face: [] , patches: Array(500).fill({}) }, "[".repeat(50000), `${'{"a":'.repeat(20000)}1${"}".repeat(20000)}`])
    assert.throws(() => parseRecipe(bad), (e) => e instanceof RecipeError && e.problems.length > 0 && e.problems.every((p) => typeof p === "string" && p && p.length < 600), JSON.stringify(bad)?.slice(0, 60));
});
test("wild values get an explanation or a finite creature", () => {
  for (const v of [1e9, -1e9, 0, "7", NaN, Infinity, null, {}, [[1]], "x".repeat(9999), true]) for (const key of ["size", "at", "point", "tip", "color", "outline", "turn", "sink", "repeat", "name", "on", "pieces", "tilt", "thick"]) for (const shape of ["ball", "tube", "flat"]) {
    try { const r = parseRecipe({ parts: [body, { ...part, shape, [key]: ["size", "at", "point"].includes(key) ? [v, v] : v }] }), j = judge(r, build(r)); assert.ok(j.problems.length || j.size.every(Number.isFinite), `${key} ${v}`); } catch (e) { assert.ok(e instanceof RecipeError, `${shape} ${key} ${String(v).slice(0, 9)}: ${e.stack}`); }
  }
});
test("text from a recipe never becomes HTML on paper", () => {
  const evil = '<img src=x onerror=alert(1)>', r = parseRecipe({ ...JSON.parse(EXAMPLE), name: evil, line: evil, parts: [{ ...body, name: "<b>x" }], face: null }), b = build(r), html = [...bookPages(b.pattern, judge(r, b), colorName, () => "data:,"), ...patternPages(b.pattern, colorName)].join(""); assert.doesNotMatch(html, /<img src=x|<b>x/); assert.match(html, /&#60;/);
});
test("the prompts carry the wish, the guide and the animal", () => {
  assert.match(chatPrompt("a shy llama"), /a shy llama[^]*THE RECIPE[^]*Edna/);
  assert.match(changePrompt("add a hat", parseRecipe(EXAMPLE)), /add a hat[^]*Edna/);
  assert.match(fixPrompt(["the hat falls"], "{ broken"), /the hat falls[^]*\{ broken/);
});
