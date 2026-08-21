import { NextResponse } from 'next/server';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw new ApiError(400, 'Request body must be valid JSON', 'INVALID_JSON');
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(400, 'Request body must be a JSON object', 'INVALID_BODY');
  }

  return value as Record<string, unknown>;
}

export function requiredString(
  value: unknown,
  field: string,
  options: { min?: number; max?: number; pattern?: RegExp } = {},
): string {
  if (typeof value !== 'string') {
    throw new ApiError(400, `${field} must be a string`, 'INVALID_INPUT');
  }

  const normalized = value.trim();
  const min = options.min ?? 1;
  const max = options.max ?? 100;

  if (normalized.length < min || normalized.length > max) {
    const range = min === max ? `${min}` : `${min}-${max}`;
    throw new ApiError(400, `${field} must be ${range} characters`, 'INVALID_INPUT');
  }
  if (options.pattern && !options.pattern.test(normalized)) {
    throw new ApiError(400, `${field} has an invalid format`, 'INVALID_INPUT');
  }

  return normalized;
}

export function positiveInteger(value: unknown, field: string): number {
  const parsed = typeof value === 'number'
    ? value
    : typeof value === 'string' && /^[1-9]\d*$/.test(value)
      ? Number(value)
      : Number.NaN;

  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new ApiError(400, `${field} must be a positive integer`, 'INVALID_INPUT');
  }
  return parsed;
}

export function optionalPositiveInteger(value: string | null, field: string): number | undefined {
  return value == null ? undefined : positiveInteger(value, field);
}

export function optionalUuid(value: unknown, field: string): string | null {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new ApiError(400, `${field} must be a UUID`, 'INVALID_INPUT');
  }
  return value.toLowerCase();
}

export function stringArray(
  value: unknown,
  field: string,
  options: { minItems?: number; maxItems?: number; maxLength?: number } = {},
): string[] {
  const minItems = options.minItems ?? 0;
  const maxItems = options.maxItems ?? 50;
  const maxLength = options.maxLength ?? 80;

  if (!Array.isArray(value) || value.length < minItems || value.length > maxItems) {
    throw new ApiError(400, `${field} must contain ${minItems}-${maxItems} items`, 'INVALID_INPUT');
  }

  const values = value.map((item, index) => requiredString(item, `${field}[${index}]`, { max: maxLength }));
  const normalized = new Set(values.map(item => item.toLocaleLowerCase('en-US')));
  if (normalized.size !== values.length) {
    throw new ApiError(400, `${field} contains duplicate names`, 'INVALID_INPUT');
  }
  return values;
}

export function databaseErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object' || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? error.code : undefined;
}

export function handleRouteError(error: unknown, context: string): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json(
      { error: error.message, ...(error.code ? { code: error.code } : {}) },
      { status: error.status },
    );
  }

  const dbCode = databaseErrorCode(error);
  if (dbCode === '23505') {
    return NextResponse.json({ error: 'That value is already in use', code: 'CONFLICT' }, { status: 409 });
  }
  if (dbCode === '23503' || dbCode === '23514') {
    return NextResponse.json({ error: 'The request conflicts with existing data', code: 'CONFLICT' }, { status: 409 });
  }

  console.error(`${context}:`, error);
  return NextResponse.json({ error: context, code: 'INTERNAL_ERROR' }, { status: 500 });
}
