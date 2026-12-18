export type HeroVideoConditions = {
  isBrowser: boolean;
  saveData?: boolean;
  effectiveType?: string;
  reducedMotion?: boolean;
};

/** Keep the static poster when streaming would be wasteful or motion was disabled. */
export function shouldUsePosterOnly({ isBrowser, saveData, effectiveType, reducedMotion }: HeroVideoConditions): boolean {
  return !isBrowser || saveData === true || effectiveType === 'slow-2g' || effectiveType === '2g' || reducedMotion === true;
}
