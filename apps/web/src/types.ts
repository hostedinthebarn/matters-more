export interface ListItem {
  id: string;
  text: string;
}

/** One answer: winner is a, b, or null for "about the same". */
export interface Answer {
  a: string;
  b: string;
  winner: string | null;
}

export interface ListData {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  items: ListItem[];
  comparisons: Answer[];
}

export interface Doc {
  version: 1;
  lists: ListData[];
}

export interface Limits {
  maxLists: number;
  maxItems: number;
  maxTextLength: number;
  maxListNameLength: number;
}

/** What the app needs from the outside world, so tests can fake both. */
export interface Env {
  now: () => string;
  newId: () => string;
}
