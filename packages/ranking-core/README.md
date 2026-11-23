# ranking-core

The pairwise ranking engine behind Which First. Pure TypeScript with no runtime dependencies, no I/O and no clock. It is ported from the Python `ranking_core` (Lyren HL-4), which replaced the Home Assistant panel's `wins / total_compared` score and its every-pair questioning.

- **Bradley-Terry** log-strengths by minorise-maximise, with a small virtual-opponent prior so undefeated and winless items stay finite. Ties count as half a win.
- **Comparisons** are `{ a, b, winner }`, with `winner` null for a tie. A repeated pair overrides the earlier answer, which doubles as undo (`withoutPair` drops one).
- **`nextPair`** skips any pair whose order already follows by chaining answers (a>b and b>c give a>c), then picks the open pair with the closest strengths. It returns null when the order is settled.
- **`rank`** orders by chained-answer order first and strength second, so a settled ranking always matches the answers, and gives a 0-100 display score.

Questions to a full order, noiseless answers, 100 shuffled orders each (`npm run measure`):

| n | mean | max | every pair |
|---|---|---|---|
| 10 | 22.1 | 23 | 45 |
| 20 | 62.1 | 66 | 190 |
| 30 | 109.7 | 115 | 435 |

For 20 items the floor for a full order is log2(20!) = 61.1 questions. The test harness replays CPython's random streams (`test/pyrandom.ts`), so these numbers match the Python version seed for seed.
