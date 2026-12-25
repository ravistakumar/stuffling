// Joins the source modules into one HTML file that works offline, and refreshes the agent skill.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GUIDE, EXAMPLE } from "../src/core/prompt.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const ORDER = ["elephant", "frog", "bunny", "whale", "penguin", "dino", "octopus", "onion"];
const virtual = { "src/web/examples.js": `export const EXAMPLES = {${ORDER.filter((k) => fs.existsSync(path.join(root, `examples/${k}.json`))).map((k) => `${JSON.stringify(k)}: ${JSON.stringify(JSON.parse(read(`examples/${k}.json`)))}`).join(",\n")}};` };

// Every module becomes a function that returns its exports, so names never clash.
function bundle(entry) {
  const ids = new Map(), out = [];
  const visit = (file) => {
    if (ids.has(file)) return ids.get(file);
    const id = `m${ids.size}`; ids.set(file, id);
    const names = [];
    let code = (virtual[file] ?? read(file)).replace(/^import\s*\{([^}]*)\}\s*from\s*"([^"]+)";?[ \t]*$/gm, (_, list, from) =>
      `const {${list.replace(/\s+as\s+/g, ": ")}} = ${visit(path.posix.join(path.posix.dirname(file), from))};`);
    if (/^import /m.test(code)) throw new Error(`unsupported import in ${file}`);
    code = code.replace(/^export\s+(const|let|class|async function|function\*?)\s+([\w$]+)/gm, (_, kind, name) => { names.push(name); return `${kind} ${name}`; });
    if (/^export\s+let /m.test(virtual[file] ?? read(file))) throw new Error(`"export let" would be frozen at its first value in ${file}`);
    if (/^export /m.test(code) || /^(const|let) [\w$]+ = [^;{(\n]*, [\w$]+ = /m.test(code.split("\n").filter((l) => names.some((n) => l.startsWith(`const ${n} =`))).join("\n"))) throw new Error(`unsupported export in ${file}`);
    out.push(`// ${file}\nconst ${id} = await (async () => {\n${code}\nreturn { ${names.join(", ")} };\n})();`);
    return id;
  };
  visit(entry);
  return out.join("\n");
}

const script = bundle("src/web/app.js").replace(/<\/script/gi, "<\\/script");
const html = read("src/web/index.html").replace("/*STYLE*/", () => read("src/web/style.css") + read("src/web/print.css")).replace("/*SCRIPT*/", () => script);
const skill = `---
name: stuffling
description: Design a stuffed animal and turn it into a printable sewing pattern whose edges really match. Use when someone asks for a plush, plushie, soft toy, teddy or stuffed animal to sew, a sewing pattern for a creature they describe, or a handmade toy from felt or fleece.
license: MIT
---

# stuffling

You describe a creature as a few simple soft shapes in a JSON recipe. The stuffling program works out the flat pieces, checks that they fit together, and makes a page to play with and print. Don't try to draw the pattern pieces yourself.

## Steps

1. Write the recipe to a file such as \`animal.json\`, following the guide below.
2. Run \`node <stuffling folder>/bin/stuffling.mjs make animal.json --picture\`. The stuffling folder is two levels above this file.
3. If it lists problems, fix the recipe and run it again.
4. With \`--picture\` it also saves a PNG of the finished animal, front and back. Look at it if you can. Fix anything that looks wrong or isn't cute.
5. Give the user the HTML page. Tell them to print it at 100% and to check the 5 cm line. Say that nobody has sewn this pattern yet, so they should try it in cheap fabric first, and that it is not a safety test for toys.

## Recipe guide

${GUIDE}

## Example

\`\`\`json
${EXAMPLE}
\`\`\`
`;
const front = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>stuffling: ask any AI for a stuffed animal, and sew it</title>
<meta property="og:title" content="Poke it. Unpick it. Sew it.">
<meta property="og:description" content="Ask any AI for a stuffed animal and get a sewing pattern whose edges really match. Free, works with any chatbot.">
<meta property="og:type" content="website">
<meta property="og:image" content="https://ravistakumar.github.io/stuffling/docs/page.png">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace("stuffling.html" + location.hash)</script>
<a href="stuffling.html">Open stuffling</a>
</html>
`;
const files = { "stuffling.html": html, "index.html": front, "skills/stuffling/SKILL.md": skill };
let stale = 0;
for (const [f, body] of Object.entries(files)) {
  const old = fs.existsSync(path.join(root, f)) ? read(f) : null;
  if (process.argv.includes("--check")) { if (old !== body) { console.error(`${f} is out of date. Run: npm run build`); stale = 1; } }
  else { fs.writeFileSync(path.join(root, f), body); console.log(`${f}  ${(body.length / 1024).toFixed(0)} KB`); }
}
process.exitCode = stale;
