# Contributing

The most welcome contribution is a photo of a sewn one, with a note on what fitted and what didn't. New example animals, shapes and outlines are welcome too.

- No dependencies. You need Node.js 20 or newer and nothing else.
- `src/core/shapes.js` holds the outlines. `src/core/body.js` puts the parts together in 3D and finds where they meet.
- `src/core/pattern.js` makes the flat pieces, the seams and the marks, and measures them again in `inspect`.
- `src/core/report.js` decides whether a creature can be sewn. `src/core/recipe.js` reads what an AI wrote and explains mistakes.
- `src/core/sheets.js` draws the printed pages. Everything has to stay inside 190 x 257 mm, so that it prints on A4 and on Letter.
- `src/core/prompt.js` is what every AI reads. If you add a shape, explain it there.
- `src/core/pick.js` holds the animals, ears, colours and names of **Make your own**. A test sews every combination.
- `src/web` is the page, and `src/web/view.js` is the soft creature. `npm run build` joins everything into `stuffling.html` and refreshes `skills/stuffling/SKILL.md`. Commit both.
- `npm test` runs all the checks. `test/pattern.test.mjs` compares the pieces with answers from school geometry. If you change the maths, add a case there that you worked out by hand.

If a pattern doesn't fit when you sew it, please open an issue with the recipe.
