export const SENSITIVE: string[];
export function servedPaths(dir: string): { file: string; url: string }[];
export function problems(o: { dir: string; origin: string; sensitive?: string[]; get?: typeof fetch }): Promise<string[]>;
export function verify(dir: string, origin: string, o?: { tries?: number; waitMs?: number }): Promise<void>;
