import { HttpError } from './http';

export function parseId(value: string, name = 'id'): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `invalid ${name}`);
  return n;
}

export function requireString(body: Record<string, unknown>, field: string): string {
  const v = body[field];
  if (typeof v !== 'string' || v.trim() === '') {
    throw new HttpError(400, `field "${field}" is required (string)`);
  }
  return v.trim();
}

export function requireInt(body: Record<string, unknown>, field: string): number {
  const v = body[field];
  if (!Number.isInteger(v)) throw new HttpError(400, `field "${field}" must be an integer`);
  return v as number;
}

export function requireGrade(body: Record<string, unknown>, field = 'value'): number {
  const v = body[field];
  if (typeof v !== 'number' || Number.isNaN(v) || v < 0 || v > 10) {
    throw new HttpError(400, `field "${field}" must be a number between 0 and 10`);
  }
  return v;
}
