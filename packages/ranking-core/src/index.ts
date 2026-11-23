// Pairwise ranking engine (Lyren HL-4). Pure functions over plain data: no I/O, no clock, no runtime deps.
export {
  bradleyTerry,
  comparison,
  dedupe,
  determined,
  nextPair,
  pairKey,
  rank,
  withoutPair,
} from "./engine.ts";
export type { BradleyTerryOptions, Comparison, Item, Ranking } from "./engine.ts";
