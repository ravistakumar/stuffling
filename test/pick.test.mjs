import test from "node:test";
import assert from "node:assert/strict";
import { ANIMALS, COLOURS, EARS, NAMES, earsOnly, makeOne } from "../src/core/pick.js";
import { parseRecipe } from "../src/core/recipe.js";
import { judge } from "../src/core/report.js";

test("every animal with every pair of ears can be sewn", () => {
  const bad = []; for (const animal of Object.keys(ANIMALS)) for (const ears of Object.keys(EARS)) { const r = judge(parseRecipe(makeOne({ animal, ears }))); if (!r.works) bad.push(`${animal}, ${ears}: ${r.problems.join(" ")}`); } assert.deepEqual(bad, []);
});
test("every colour gives a clean recipe that reads back the same", () => {
  for (const colour of Object.keys(COLOURS)) { const r = parseRecipe(makeOne({ animal: "dino", colour })); assert.equal(r.parts[0].color, COLOURS[colour][0]); assert.deepEqual(parseRecipe(JSON.parse(JSON.stringify(r))), r); }
});
test("a name is kept, and strange choices still make an animal", () => {
  assert.equal(parseRecipe(makeOne({ name: "  Aunt Vera " })).name, "Aunt Vera"); assert.equal(makeOne({ name: "   " }).name, NAMES[0]);
  for (const odd of [undefined, {}, { animal: "constructor", colour: "__proto__", ears: 7, name: 12 }, { animal: null }]) assert.ok(parseRecipe(makeOne(odd)).parts.length > 3);
  for (const ears of Object.keys(EARS)) assert.ok(parseRecipe(earsOnly(ears)));
});
