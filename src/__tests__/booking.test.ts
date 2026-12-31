import { describe, expect, it } from 'vitest';
import {
  submitViewingRequest,
  validateViewingRequest,
} from '../services/booking';

describe('Booking validation & honest preview submission', () => {
  it('flags missing name, bad email, past date, and sold residences', () => {
    const errs = validateViewingRequest(
      {
        fullName: 'A',
        email: 'not-an-email',
        phone: 'abc',
        preferredDate: '2020-01-01',
        residenceId: '15B', // sold
        preferredTime: 'golden',
      },
      '2026-12-23',
    );
    expect(errs.fullName).toBeDefined();
    expect(errs.email).toBeDefined();
    expect(errs.phone).toBeDefined();
    expect(errs.preferredDate).toBeDefined();
    expect(errs.residenceId).toBeDefined();
  });

  it('returns an honest simulated preview receipt for valid entries', async () => {
    const receipt = await submitViewingRequest({
      fullName: 'Elena Vance',
      email: 'elena@example.com',
      phone: '',
      preferredDate: '2027-01-15',
      residenceId: '13B',
      preferredTime: 'golden',
    });
    expect(receipt.mode).toBe('preview');
    expect(receipt.firstName).toBe('Elena');
    expect(receipt.residenceLabel).toBe('13B · The Tamarind');
    expect(receipt.referenceCode.startsWith('PREVIEW-')).toBe(true);
  });
});
