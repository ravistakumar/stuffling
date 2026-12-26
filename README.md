# stuffling

**Pick a stuffed animal or ask any AI for one, and get a sewing pattern whose edges really match.**

**[Open stuffling](https://ravistakumar.github.io/stuffling/)** on your phone or computer. Nothing to install, no account.

[![A soft toy elephant falls apart into flat pieces and matching edges light up. Someone presses Make your own, picks a bunny, floppy ears, blue and the name Big Susan, and its 34 pieces fly in and sew themselves together. Then they ask an AI for a penguin who works in accounts, copy its answer and paste it back, and the penguin is sewn together too. They press Print the pattern, and the printed sheets slide in.](docs/film.gif)](docs/film.mp4)

<sub>45 seconds, no sound. [Sharper video](docs/film.mp4). The page is real. The chat is a mock-up, and its answer is [one of the examples](examples/penguin.json).</sub>

You say who you want. Your AI designs it from simple soft shapes. stuffling works out the flat pieces, checks that every edge is as long as the edge it is sewn to, and prints them in real size with seam allowance, matching marks and steps.

Your cat as a wizard. A dinosaur with tiny arms and a big heart. An onion with feelings.

**An honest word first:** the maths is checked, but nobody has sewn one of these yet. Try cheap fabric before the good fleece.

## Make one

You need felt or fleece, toy stuffing, thread, a needle, pins and scissors. The first page tells you how much.

1. [Open stuffling](https://ravistakumar.github.io/stuffling/).
2. Press **Make your own** and pick an animal, ears, a color and a name. The flat pieces fly in and sew themselves together. No AI needed.
3. Or ask an AI for anybody you like. Say who it should be and press **ChatGPT**, **Claude** or **Gemini**. That copies your request and opens the chat. Paste it there and send it.
4. The answer looks like code. That is right: copy all of it, come back and press **Paste the answer**.
5. Press **Print the pattern**. Print it at 100% and check that the line at the bottom is 5 cm long. A4 and Letter both work. The first page says what you need and how to sew it.

You can also poke your animal, turn it around, and press **Unpick it** to see it fall apart into its pieces.

The whole app is one file, so you can also keep it: open [`stuffling.html`](stuffling.html) here on GitHub, press the download button, and open the saved file. It works offline.

stuffling itself sends nothing anywhere: the only thing that sees your idea is the chatbot you paste it into. Your wish and your last 12 animals are kept in your own browser, and one button forgets them.

## How it works

```mermaid
flowchart TD
    A[Your idea] --> B[Your AI writes<br/>a small recipe]
    B --> C[stuffling<br/>measures every seam]
    C -->|good| D[Print the pattern and sew it]
    C -->|a problem| E[A message to paste<br/>back to your AI]
    E --> B
```

## What it checks, and what it doesn't

If one of these checks fails, the page says what is wrong and writes a fix request for your AI.

- **Every seam.** Both edges are measured on the curves that get printed. They must be the same length, and the little triangles must meet.
- **Every piece.** The seam allowance must go round every bend without crossing itself, and the piece must fit the paper or be split with glue marks.
- **Every part.** Arms and ears must touch the body, their openings must fit the outline they are sewn on, they must not run into each other, and tubes must be wide enough to turn inside out.
- **Standing.** It estimates where the middle of the weight is, and says if the animal would probably fall over.

These things are **not** checked:

- The neck. A stuffed head on a stuffed body pushes back. Keep both soft where they meet, press, and sew round twice.
- How your fabric stretches, and how firmly you stuff it. Both change the shape. Sizes, fabric and stuffing amounts are estimates.
- Safety. This is not a safety test for toys. For a small child, sew the face with thread, use no buttons or beads, and tug hard on every seam.

## Let your AI agent do all of it

You need [Node.js](https://nodejs.org) 20 or newer and a copy of this repository. There is nothing else to install.

**Apps that support MCP** (Claude Desktop, Cursor and many others): add this to the app's MCP settings, with your own path.

```json
{
  "mcpServers": {
    "stuffling": { "command": "node", "args": ["/path/to/stuffling/bin/stuffling.mjs", "mcp"] }
  }
}
```

Then say "make a sewing pattern for a shy moose". The AI gets a preview picture from the front and the back, so it can look at its own animal and improve it. The page lands in a `stuffling` folder in your home folder.

**Coding agents** (Claude Code, Codex and others that read skills): point the agent at [`skills/stuffling/SKILL.md`](skills/stuffling/SKILL.md).

**Scripts:**

```bash
node bin/stuffling.mjs make examples/frog.json --picture
```

It writes the page and a preview picture, and exits with 0 when everything fits and 1 when the recipe needs changes, and says which. `--json` prints the same as data.

## What a recipe looks like

<details>
<summary>See a complete example</summary>

The AI only writes simple shapes, in centimetres. It says where each part sits on the body as two angles, so nothing floats. This is a complete animal:

```json
{
  "name": "Small Bear, Big Plans",
  "line": "Has a meeting at three.",
  "stands": true,
  "parts": [
    { "name": "body", "shape": "pear", "size": [12, 12], "color": "#c9a07a", "front": "#fbf3e2", "flat_bottom": true },
    { "name": "head", "shape": "ball", "size": [13, 12], "on": "body", "at": [0, 84], "color": "#c9a07a" },
    { "name": "ears", "shape": "flat", "outline": "round", "size": [4.6, 4], "on": "head", "at": [52, 46], "pair": true, "color": "#c9a07a", "inside": "#f3a6b4" },
    { "name": "legs", "shape": "tube", "size": [4.6, 5], "tip": 5, "on": "body", "at": [40, -28], "point": [26, -4], "pair": true, "color": "#c9a07a", "sole": "#fbf3e2" }
  ],
  "face": {
    "on": "head",
    "eyes": { "style": "dot", "size": 1.6, "at": [26, 6] },
    "nose": { "size": 2, "at": [0, -4] },
    "mouth": { "style": "smile", "size": 3, "at": [0, -16] }
  }
}
```

There are balls, eggs, pears and drops for bodies, tubes and cones for limbs, and eight flat outlines for ears, wings and fins. The full format is in the [guide the AI reads](skills/stuffling/SKILL.md), and there are eight animals to start from in [`examples`](examples).

</details>

## Good to know

- **How do flat pieces make a ball?** Like the slices of an orange. The long edge of each slice is exactly as long as the line from the top of the ball to the bottom. A tube or a cone unrolls flat without any stretching at all.
- **Are there other tools?** Yes. [Plushify](https://plushify.net) turns a finished 3D model into a pattern, and you choose the seams. stuffling is for people who only have an idea.
- **Can it use a photo or a 3D model?** No. It only knows simple soft shapes.

## Licence

[MIT](LICENSE). The animals and patterns you make are yours.
