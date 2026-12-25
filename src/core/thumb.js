// A small picture for the shelf.
import { parseRecipe } from "./recipe.js";
import { build } from "./report.js";
import { half, paint } from "./render.js";
export function thumb(recipe) { const b = build(parseRecipe(recipe)); return half(paint(b.made, b.model, { width: 280, height: 280, around: 22, up: 10, zoom: 1.3, clear: true })); }
