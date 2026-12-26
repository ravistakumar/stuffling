// Your own animal from a few taps, with no AI: an animal, a colour, some ears and a name become an ordinary recipe.
export const COLOURS = {
  ginger: ["#ee9444", "#fbe6c6", "#f7b3a6"], brown: ["#a8744f", "#efd9b8", "#e9a596"], yellow: ["#f4c63f", "#fff3cf", "#f29a6b"], green: ["#6fae4e", "#e9efb0", "#f4c95d"],
  blue: ["#7ea3cf", "#dbe7f4", "#f3a6b4"], purple: ["#9a7fd1", "#e6dcf6", "#f5b2d0"], cherry: ["#d9486f", "#fbd3d6", "#ffc27a"], // the fur, the tummy, the inside of the ears
};
const pink = "#f79aa6";
export const EARS = {
  pointy: { say: "Pointy", line: "Those ears are borrowed. Don't mention it.", part: { outline: "point", size: [6, 6.4], at: [56, 46], point: [46, 58] } },
  floppy: { say: "Floppy", line: "Trips over them. Blames you.", part: { outline: "paddle", size: [6, 11], at: [76, 40], point: [102, -22] } },
  long: { say: "Long", line: "Can hear you opening the fridge.", part: { outline: "long", size: [6, 15], at: [48, 58], point: [70, 40] } },
  round: { say: "Round", line: "Somebody said biscuits. Those ears heard it.", part: { outline: "round", size: [6.6, 6], at: [60, 40], point: [58, 44] } },
  huge: { say: "Huge", line: "Please keep away from strong wind.", part: { outline: "round", size: [11, 10.5], at: [84, 16], point: [98, 8] } },
  none: { say: "None", line: "Has no ears. Never listened anyway.", part: null },
};
const head = (shape, size) => ({ name: "head", shape, size, on: "body", at: [0, 82] }), eyes = (at, size = 1.8, style = "dot") => ({ style, size, at });
export const ANIMALS = {
  cat: { say: "Cat", ears: "pointy", line: "Will sit on your sewing. Always.", head: head("ball", [14, 12]), more: () => [{ name: "tail", shape: "tube", size: [4, 10], tip: 3.6, on: "body", at: [180, -20], point: [150, 14], color: "fur", sole: "light" }], face: { eyes: eyes([28, 5], 2), nose: { size: 1.5, at: [0, -5], color: "#e5808a" }, mouth: { style: "cat", size: 2.8, at: [0, -15] }, cheeks: { size: 2, at: [45, -13], color: pink } } },
  dog: { say: "Dog", ears: "floppy", line: "Loves you already. No questions asked.", head: head("ball", [13.5, 12.5]), more: () => [{ name: "snout", shape: "ball", size: [7, 5.6], on: "head", at: [0, -16], color: "light" }, { name: "tail", shape: "cone", size: [4, 7], on: "body", at: [180, -20], point: [160, 40], color: "fur" }], face: { eyes: eyes([31, 15]), nose: { on: "snout", size: 2.2, at: [0, 24], color: "#2b2430" }, mouth: { on: "snout", style: "open", size: 2.2, at: [0, -24] } } },
  bunny: { say: "Bunny", ears: "long", line: "Ate the instructions.", head: head("egg", [12.5, 11]), more: () => [{ name: "tail", shape: "ball", size: [5, 5], on: "body", at: [180, -22], color: "light" }], face: { eyes: eyes([27, 4], 1.7), nose: { size: 1.7, at: [0, -6], color: "#e5808a" }, mouth: { style: "cat", size: 2.6, at: [0, -17] }, cheeks: { size: 2, at: [44, -14], color: pink } } },
  bear: { say: "Bear", ears: "round", line: "Sleeps from October to the weekend.", head: head("ball", [14, 12.5]), more: () => [{ name: "snout", shape: "ball", size: [6, 4.6], on: "head", at: [0, -14], color: "light" }], face: { eyes: eyes([29, 10], 1.7), nose: { on: "snout", size: 2, at: [0, 22], color: "#3a2a2e" }, mouth: { on: "snout", style: "smile", size: 2, at: [0, -16] }, cheeks: { size: 2, at: [46, -10], color: pink } } },
  elephant: { say: "Elephant", ears: "huge", line: "Remembers what you did to the carpet.", head: head("ball", [14, 13]), more: () => [{ name: "trunk", shape: "tube", size: [4.4, 8], tip: 3, on: "head", at: [0, -16], point: [0, -30], color: "fur", sole: "ear" }], face: { eyes: eyes([27, 9], 2), cheeks: { size: 2, at: [44, -12], color: pink } } },
  dino: { say: "Dino", ears: "none", line: "Roars at spoons.", head: head("egg", [12.5, 11.5]), more: () => [{ name: "snout", shape: "ball", size: [7.5, 6], on: "head", at: [0, -16], color: "fur" }, { name: "tail", shape: "cone", size: [6.4, 11], on: "body", at: [180, -26], point: [180, 4], color: "fur" }, { name: "head spikes", shape: "flat", size: [3.4, 4], outline: "point", on: "head", at: [180, 64], turn: 90, repeat: { count: 3, step: [0, -38] }, color: "ear" }], face: { eyes: eyes([34, 16]), mouth: { on: "snout", style: "smile", size: 3.4, at: [0, -14] }, cheeks: { size: 1.8, at: [56, -6], color: pink } } },
};
export const NAMES = ["Captain Crumbs", "Big Susan", "Sir Naps a Lot", "Kevin", "Doctor Wobble", "Auntie Fluff", "Mister Socks", "Lady Pudding", "Count Snackula", "Gerald the Brave", "Noodle", "Agent Pickles", "Tiny Boss", "Professor Oops"];

const pickOf = (all, k) => (Object.hasOwn(all, k) ? k : Object.keys(all)[0]);
export function makeOne({ animal, colour, ears, name } = {}) {
  const A = ANIMALS[pickOf(ANIMALS, animal)], [fur, light, ear] = COLOURS[pickOf(COLOURS, colour)], kind = Object.hasOwn(EARS, ears) ? ears : A.ears, E = EARS[kind], paint = { fur, light, ear }, dye = (p) => ({ ...p, color: paint[p.color], ...(p.sole && { sole: paint[p.sole] }) });
  return {
    name: String(name ?? "").trim() || NAMES[0], line: kind === A.ears ? A.line : E.line, stands: true,
    parts: [
      { name: "body", shape: "pear", size: [14, 14], color: fur, front: light, flat_bottom: true }, { ...A.head, color: fur },
      ...(E.part ? [{ name: "ears", shape: "flat", on: "head", pair: true, color: fur, inside: ear, ...E.part }] : []), ...A.more().map(dye),
      { name: "legs", shape: "tube", size: [5.2, 5.4], tip: 6, on: "body", at: [40, -28], point: [26, -4], pair: true, color: fur, sole: light }, { name: "arms", shape: "tube", size: [3.8, 6], tip: 4.2, on: "body", at: [68, 22], point: [54, -30], pair: true, color: fur },
    ],
    face: { on: "head", ...A.face },
  };
}
// A bare head, for the picture on an ears button.
export const earsOnly = (ears) => ({ name: EARS[ears].say, parts: [{ name: "head", shape: "ball", size: [14, 12.5], color: COLOURS.blue[0] }, ...(EARS[ears].part ? [{ name: "ears", shape: "flat", on: "head", pair: true, color: COLOURS.blue[0], inside: COLOURS.blue[2], ...EARS[ears].part }] : [])], face: { on: "head", eyes: eyes([27, 2], 2) } });
