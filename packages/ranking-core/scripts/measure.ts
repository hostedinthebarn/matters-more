// Questions needed to fully order n items, over 100 shuffled orders per row.
// Same seeds and random streams as the Python scripts/measure.py, so the numbers compare directly.
// Usage (from the repo root): npm run measure
import { run, itemsOf, shuffledOrder, truthOf } from "../test/harness.ts";

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

for (const n of [5, 10, 20, 30]) {
  for (const noise of [0.0, 0.1]) {
    const qs: number[] = [];
    let ok = 0;
    for (let seed = 0; seed < 100; seed++) {
      const order = shuffledOrder(n, seed);
      const { ranking, questions } = run(itemsOf(n), truthOf(order), { noise, seed });
      qs.push(questions);
      if (ranking.order.every((it, k) => it === order[k])) ok++;
    }
    const mean = qs.reduce((a, b) => a + b, 0) / qs.length;
    console.log(
      `n=${String(n).padStart(2)} noise=${noise.toFixed(1)} mean=${mean.toFixed(1).padStart(6)} ` +
        `median=${median(qs).toFixed(1).padStart(5)} max=${String(Math.max(...qs)).padStart(3)} ` +
        `exact=${ok}% round-robin=${(n * (n - 1)) / 2}`,
    );
  }
}
