export interface WebConfig {
  site: { name: string; origin: string };
  launch: { date: string; timeZone: string };
  legal: { lastUpdated: string };
  limits: { maxLists: number; maxItems: number; maxTextLength: number; maxListNameLength: number };
}
export function readConfig(): WebConfig;
export function build(options?: { outDir?: string; now?: Date; config?: WebConfig }): Promise<{ launched: boolean; outDir: string }>;
