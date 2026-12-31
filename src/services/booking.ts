import { getResidence } from '../data/property';

export type ViewingWindow = 'morning' | 'afternoon' | 'golden';

export interface ViewingRequestInput {
  fullName: string;
  email: string;
  phone: string;
  preferredDate: string;
  residenceId: string; // unit ID or 'help'
  preferredTime: ViewingWindow;
  idempotencyKey?: string;
}

export interface ViewingFieldErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  preferredDate?: string;
  residenceId?: string;
}

export interface ViewingReceipt {
  mode: 'preview' | 'live';
  referenceCode: string;
  firstName: string;
  residenceLabel: string;
  preferredDate: string;
  preferredTime: ViewingWindow;
  idempotencyKey: string;
  submittedAtIso: string;
}

export function getTodayIsoLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function validateViewingRequest(
  input: ViewingRequestInput,
  todayIso: string = getTodayIsoLocal(),
): ViewingFieldErrors {
  const errors: ViewingFieldErrors = {};
  const trimmedName = input.fullName.trim();
  if (trimmedName.length < 2) {
    errors.fullName = 'Please enter your full name.';
  }

  const trimmedEmail = input.email.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailPattern.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }

  const trimmedPhone = input.phone.trim();
  if (trimmedPhone.length > 0 && !/^[+()\-.\s\d]{7,24}$/.test(trimmedPhone)) {
    errors.phone = 'Please enter a valid phone number or leave it blank.';
  }

  if (!input.preferredDate) {
    errors.preferredDate = 'Please choose a preferred date.';
  } else if (input.preferredDate < todayIso) {
    errors.preferredDate = 'Please select today or a future date.';
  }

  if (input.residenceId !== 'help') {
    const res = getResidence(input.residenceId);
    if (!res) {
      errors.residenceId = 'Please choose a valid residence.';
    } else if (res.status === 'sold') {
      errors.residenceId = `${res.displayLevel} is already sold. Please select another residence.`;
    }
  }

  return errors;
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `preview-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Single submission adapter interface.
 * In concept preview mode, NO network request is sent and NO personal data is persisted.
 * A production deployment can swap this implementation for a POST to `/api/viewings`
 * using the idempotency key for atomic persistence and safe retries.
 */
export async function submitViewingRequest(input: ViewingRequestInput): Promise<ViewingReceipt> {
  const errors = validateViewingRequest(input);
  if (Object.keys(errors).length > 0) {
    const firstMsg = Object.values(errors)[0] ?? 'Invalid viewing request.';
    throw new Error(firstMsg);
  }

  // Brief non-blocking async boundary matching future API contract
  await new Promise((resolve) => setTimeout(resolve, 260));

  const firstName = input.fullName.trim().split(/\s+/)[0] || 'Guest';
  const res = input.residenceId === 'help' ? undefined : getResidence(input.residenceId);
  const residenceLabel = res
    ? `${res.displayLevel} · ${res.name}`
    : 'Private advisor consultation';

  return {
    mode: 'preview',
    referenceCode: `PREVIEW-${Math.floor(10000 + Math.random() * 89999)}`,
    firstName,
    residenceLabel,
    preferredDate: input.preferredDate,
    preferredTime: input.preferredTime,
    idempotencyKey: input.idempotencyKey ?? createIdempotencyKey(),
    submittedAtIso: new Date().toISOString(),
  };
}
