export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export const DRINK_POINTS = {
  beer: 1,
  wine: 2,
  shot: 3,
} as const;

export type DrinkType = keyof typeof DRINK_POINTS;

export function isDrinkType(value: unknown): value is DrinkType {
  return typeof value === 'string' && Object.hasOwn(DRINK_POINTS, value);
}

export const INVITE_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
