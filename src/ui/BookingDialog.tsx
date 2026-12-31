import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { BRAND } from '../config/brand';
import { RESIDENCES, getResidence } from '../data/property';
import { useExperienceStore } from '../store/experience-store';
import {
  createIdempotencyKey,
  getTodayIsoLocal,
  submitViewingRequest,
  validateViewingRequest,
  type ViewingFieldErrors,
  type ViewingReceipt,
  type ViewingWindow,
} from '../services/booking';

/** Architectural preview SVG artwork shown if no live WebGL snapshot has been captured yet. */
function ArchitecturalPreviewArt({ level, isPenthouse }: { level: string; isPenthouse: boolean }) {
  return (
    <svg
      viewBox="0 0 400 500"
      className="w-full h-full object-cover block"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="skyB" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6a6d85" />
          <stop offset="48%" stopColor="#c7a899" />
          <stop offset="100%" stopColor="#2e2723" />
        </linearGradient>
        <linearGradient id="roomGlow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f3e6d0" />
          <stop offset="100%" stopColor="#5e4b38" />
        </linearGradient>
      </defs>
      <rect width="400" height="500" fill="url(#skyB)" />
      <rect x="0" y="295" width="400" height="205" fill="#2c241e" />
      <ellipse cx="200" cy="88" rx="165" ry="44" fill="none" stroke="#efe9df" strokeWidth="3.5" strokeOpacity="0.9" />
      {Array.from({ length: 12 }).map((_, i) => (
        <line
          key={i}
          x1={i * 36}
          y1="100"
          x2={i * 36}
          y2="302"
          stroke="#463122"
          strokeWidth={i % 2 === 0 ? 4 : 2.5}
        />
      ))}
      <ellipse cx="200" cy="365" rx="145" ry="52" fill="#e5dac8" />
      <ellipse cx="200" cy="355" rx="115" ry="38" fill="#cbbda8" />
      <ellipse cx="200" cy="348" rx="40" ry="18" fill={isPenthouse ? '#7fe7ec' : '#ffcf88'} opacity="0.88" />
      <text
        x="200"
        y="258"
        textAnchor="middle"
        fill="#efe9df"
        opacity="0.22"
        style={{ fontFamily: '"Cormorant Garamond", serif', fontSize: '46px' }}
      >
        {level}
      </text>
      <rect width="400" height="500" fill="url(#roomGlow)" opacity="0.06" />
    </svg>
  );
}

export function BookingDialog() {
  const isBookingOpen = useExperienceStore((s) => s.isBookingOpen);
  const bookingResidenceId = useExperienceStore((s) => s.bookingResidenceId);
  const closeBooking = useExperienceStore((s) => s.closeBooking);
  const setBookingResidenceId = useExperienceStore((s) => s.setBookingResidenceId);
  const liveSnapshots = useExperienceStore((s) => s.liveSnapshots);

  const dialogRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const prevFocusedRef = useRef<HTMLElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState(() => getTodayIsoLocal());
  const [preferredTime, setPreferredTime] = useState<ViewingWindow>('golden');
  const [errors, setErrors] = useState<ViewingFieldErrors>({});
  const [shakeKeys, setShakeKeys] = useState<Record<string, number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ViewingReceipt | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());

  const selectedRes = useMemo(
    () => (bookingResidenceId ? getResidence(bookingResidenceId) : undefined),
    [bookingResidenceId],
  );
  const displayRes = selectedRes ?? getResidence('13B');

  // Capture focus on open, restore on close, trap Tab inside dialog
  useEffect(() => {
    if (!isBookingOpen) return;
    prevFocusedRef.current = document.activeElement as HTMLElement | null;
    idempotencyKeyRef.current = createIdempotencyKey();
    setReceipt(null);
    setSubmitError(null);
    setErrors({});

    const raf = requestAnimationFrame(() => {
      firstInputRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      prevFocusedRef.current?.focus?.();
    };
  }, [isBookingOpen]);

  if (!isBookingOpen) return null;

  const previewUrl =
    (selectedRes && liveSnapshots[`booking-${selectedRes.id}`]) ||
    liveSnapshots['booking-latest'] ||
    null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const payload = {
      fullName,
      email,
      phone,
      preferredDate,
      residenceId: bookingResidenceId ?? 'help',
      preferredTime,
      idempotencyKey: idempotencyKeyRef.current,
    };

    const nextErrors = validateViewingRequest(payload);
    setErrors(nextErrors);
    const errKeys = Object.keys(nextErrors);
    if (errKeys.length > 0) {
      setShakeKeys((prev) => {
        const updated = { ...prev };
        for (const k of errKeys) updated[k] = (updated[k] ?? 0) + 1;
        return updated;
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const resReceipt = await submitViewingRequest(payload);
      setReceipt(resReceipt);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to preview request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForAnother = () => {
    setReceipt(null);
    idempotencyKeyRef.current = createIdempotencyKey();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 md:p-6 pointer-events-auto"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeBooking();
      }}
      style={{
        background: 'rgba(6, 5, 4, 0.62)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="premier-booking-title"
        className="glass-panel-strong panel-enter relative w-full max-w-[840px] md:h-[540px] max-h-[92dvh] rounded-[24px] overflow-hidden grid grid-cols-1 md:grid-cols-[46%_54%]"
        style={{ background: 'rgba(18, 14, 11, 0.96)' }}
      >
        {/* Close circle button top right */}
        <button
          type="button"
          onClick={closeBooking}
          aria-label="Close booking dialog"
          className="cursor-pointer absolute right-4 top-4 z-20 w-[38px] h-[38px] rounded-full flex items-center justify-center border transition-colors hover:bg-[rgba(239,233,223,0.12)]"
          style={{
            borderColor: 'rgba(239, 233, 223, 0.22)',
            color: 'var(--cream)',
          }}
        >
          <X size={16} />
        </button>

        {/* Left panel: freshly rendered residence visual & stats */}
        <div className="relative h-[160px] md:h-full p-2.5 md:p-3">
          <div className="relative w-full h-full rounded-[16px] overflow-hidden">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={displayRes ? `${displayRes.displayLevel} ${displayRes.name} preview` : 'Premier residence preview'}
                className="w-full h-full object-cover"
              />
            ) : (
              <ArchitecturalPreviewArt
                level={displayRes?.displayLevel ?? 'PREMIER'}
                isPenthouse={displayRes?.isPenthouseGroup ?? false}
              />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to top, rgba(11, 9, 7, 0.82) 0%, rgba(11, 9, 7, 0.14) 55%, rgba(11, 9, 7, 0.08) 100%)',
              }}
            />
            <div className="absolute inset-x-4 bottom-4 md:inset-x-5 md:bottom-5">
              <div className="label-tracked" style={{ color: 'rgba(216, 185, 138, 0.9)', fontSize: '9px' }}>
                {BRAND.name} · {BRAND.district}
              </div>
              <div className="font-serif-display text-[26px] md:text-[31px] leading-tight mt-0.5" style={{ color: 'var(--cream)' }}>
                {selectedRes
                  ? `${selectedRes.displayLevel} · ${selectedRes.name}`
                  : 'Help me choose'}
              </div>
              {selectedRes && (
                <div className="text-[12px] mt-1" style={{ color: 'rgba(239, 233, 223, 0.82)' }}>
                  {selectedRes.interiorArea} m² · {selectedRes.terraceArea} m² terrace · {Math.round(selectedRes.elevation)} m up
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right panel: Editorial form or preview confirmation */}
        <div className="premier-scroll px-6 py-5 md:px-9 md:py-8 flex flex-col justify-center">
          {receipt ? (
            <div className="flex flex-col items-start gap-4 py-4">
              <svg viewBox="0 0 56 56" className="w-[52px] h-[52px]" aria-hidden="true">
                <circle
                  cx="28"
                  cy="28"
                  r="25"
                  fill="rgba(143, 184, 136, 0.14)"
                  stroke="var(--gold)"
                  strokeWidth="1.5"
                />
                <path
                  d="M 18 29 L 25 36 L 39 21"
                  fill="none"
                  stroke="var(--cream)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="tick-draw-path"
                />
              </svg>
              <div>
                <div className="label-tracked" style={{ color: 'var(--gold)' }}>
                  Simulated preview receipt · {receipt.referenceCode}
                </div>
                <h2
                  id="premier-booking-title"
                  className="font-serif-display text-[36px] leading-[1.02] mt-2"
                  style={{ color: 'var(--cream)' }}
                >
                  Thank you, <em className="italic">{receipt.firstName}.</em>
                </h2>
                <p className="text-[13.5px] leading-relaxed mt-3" style={{ color: 'var(--muted)' }}>
                  Preview prepared for <strong style={{ color: 'var(--cream)' }}>{receipt.residenceLabel}</strong> on{' '}
                  <strong style={{ color: 'var(--cream)' }}>{receipt.preferredDate}</strong> (
                  {receipt.preferredTime === 'golden' ? 'Golden hour' : receipt.preferredTime}).
                </p>
                <p className="text-[12px] leading-relaxed mt-2" style={{ color: 'rgba(216, 185, 138, 0.9)' }}>
                  {BRAND.conceptDisclosure}
                </p>
              </div>
              <div className="flex items-center gap-3 mt-2">
                <button
                  type="button"
                  onClick={closeBooking}
                  className="cursor-pointer rounded-full px-6 h-[42px] text-[13px] font-semibold"
                  style={{ background: 'var(--cream)', color: '#16120e' }}
                >
                  Return to tour
                </button>
                <button
                  type="button"
                  onClick={resetForAnother}
                  className="cursor-pointer rounded-full px-4 h-[42px] text-[12.5px] border"
                  style={{ borderColor: 'rgba(239, 233, 223, 0.24)', color: 'var(--cream)' }}
                >
                  Edit preview
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
              <div>
                <div className="label-tracked" style={{ color: 'var(--gold)', fontSize: '9.5px' }}>
                  {BRAND.booking.eyebrow}
                </div>
                <h2
                  id="premier-booking-title"
                  className="font-serif-display text-[36px] md:text-[42px] leading-[0.98] font-normal mt-1.5"
                  style={{ color: 'var(--cream)' }}
                >
                  {BRAND.booking.titleLead}
                  <br />
                  <em className="italic">{BRAND.booking.titleItalic}</em>
                </h2>
              </div>

              {/* Name & Email row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-1">
                <div key={`name-${shakeKeys.fullName ?? 0}`} className={errors.fullName ? 'field-shake' : ''}>
                  <label htmlFor="bk-name" className="label-tracked block mb-1" style={{ color: 'var(--gold)', fontSize: '9px' }}>
                    Full name
                  </label>
                  <input
                    ref={firstInputRef}
                    id="bk-name"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (errors.fullName) setErrors((p) => ({ ...p, fullName: undefined }));
                    }}
                    placeholder="Alex Mercer"
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={errors.fullName ? 'bk-name-err' : undefined}
                    className="w-full bg-transparent border-b pb-2 text-[14px] focus:outline-none transition-colors"
                    style={{
                      borderColor: errors.fullName ? '#e07a5f' : 'rgba(216, 185, 138, 0.55)',
                      color: 'var(--cream)',
                    }}
                  />
                  {errors.fullName && (
                    <p id="bk-name-err" role="alert" className="text-[11px] mt-1" style={{ color: '#f29e86' }}>
                      {errors.fullName}
                    </p>
                  )}
                </div>

                <div key={`email-${shakeKeys.email ?? 0}`} className={errors.email ? 'field-shake' : ''}>
                  <label htmlFor="bk-email" className="label-tracked block mb-1" style={{ color: 'var(--muted)', fontSize: '9px' }}>
                    Email
                  </label>
                  <input
                    id="bk-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                    }}
                    placeholder="name@example.com"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'bk-email-err' : undefined}
                    className="w-full bg-transparent border-b pb-2 text-[14px] focus:outline-none transition-colors"
                    style={{
                      borderColor: errors.email ? '#e07a5f' : 'rgba(239, 233, 223, 0.25)',
                      color: 'var(--cream)',
                    }}
                  />
                  {errors.email && (
                    <p id="bk-email-err" role="alert" className="text-[11px] mt-1" style={{ color: '#f29e86' }}>
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              {/* Phone & Date row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div key={`phone-${shakeKeys.phone ?? 0}`} className={errors.phone ? 'field-shake' : ''}>
                  <label htmlFor="bk-phone" className="label-tracked block mb-1" style={{ color: 'var(--muted)', fontSize: '9px' }}>
                    Phone (optional)
                  </label>
                  <input
                    id="bk-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
                    }}
                    placeholder="+1 555 0100"
                    aria-invalid={Boolean(errors.phone)}
                    className="w-full bg-transparent border-b pb-2 text-[14px] focus:outline-none transition-colors"
                    style={{
                      borderColor: errors.phone ? '#e07a5f' : 'rgba(239, 233, 223, 0.25)',
                      color: 'var(--cream)',
                    }}
                  />
                  {errors.phone && (
                    <p role="alert" className="text-[11px] mt-1" style={{ color: '#f29e86' }}>
                      {errors.phone}
                    </p>
                  )}
                </div>

                <div key={`date-${shakeKeys.preferredDate ?? 0}`} className={errors.preferredDate ? 'field-shake' : ''}>
                  <label htmlFor="bk-date" className="label-tracked block mb-1" style={{ color: 'var(--gold)', fontSize: '9px' }}>
                    Preferred date ({BRAND.propertyTimezone})
                  </label>
                  <input
                    id="bk-date"
                    type="date"
                    min={getTodayIsoLocal()}
                    value={preferredDate}
                    onChange={(e) => {
                      setPreferredDate(e.target.value);
                      if (errors.preferredDate) setErrors((p) => ({ ...p, preferredDate: undefined }));
                    }}
                    aria-invalid={Boolean(errors.preferredDate)}
                    className="w-full bg-transparent border-b pb-2 text-[14px] focus:outline-none"
                    style={{
                      borderColor: errors.preferredDate ? '#e07a5f' : 'rgba(239, 233, 223, 0.25)',
                      color: 'var(--cream)',
                    }}
                  />
                  {errors.preferredDate && (
                    <p role="alert" className="text-[11px] mt-1" style={{ color: '#f29e86' }}>
                      {errors.preferredDate}
                    </p>
                  )}
                </div>
              </div>

              {/* Residence select */}
              <div key={`res-${shakeKeys.residenceId ?? 0}`} className={errors.residenceId ? 'field-shake' : ''}>
                <label htmlFor="bk-residence" className="label-tracked block mb-1" style={{ color: 'var(--muted)', fontSize: '9px' }}>
                  Residence
                </label>
                <select
                  id="bk-residence"
                  value={bookingResidenceId ?? 'help'}
                  onChange={(e) => setBookingResidenceId(e.target.value === 'help' ? null : e.target.value)}
                  className="w-full bg-transparent border-b pb-2 text-[14px] focus:outline-none cursor-pointer"
                  style={{
                    borderColor: errors.residenceId ? '#e07a5f' : 'rgba(239, 233, 223, 0.25)',
                    color: 'var(--cream)',
                  }}
                >
                  <option value="help" style={{ background: '#16120e', color: '#efe9df' }}>
                    Help me choose
                  </option>
                  {RESIDENCES.map((r) => (
                    <option
                      key={r.id}
                      value={r.id}
                      disabled={r.status === 'sold'}
                      style={{
                        background: '#16120e',
                        color: r.status === 'sold' ? '#7a7268' : '#efe9df',
                      }}
                    >
                      {r.displayLevel} · {r.name} {r.status === 'sold' ? '(Sold)' : r.status === 'reserved' ? '(Reserved)' : ''}
                    </option>
                  ))}
                </select>
                {errors.residenceId && (
                  <p role="alert" className="text-[11px] mt-1" style={{ color: '#f29e86' }}>
                    {errors.residenceId}
                  </p>
                )}
              </div>

              {/* Preferred viewing time pills */}
              <fieldset className="flex items-center gap-2 pt-0.5">
                <legend className="sr-only">Preferred time of day</legend>
                {([
                  { id: 'morning', label: 'Morning' },
                  { id: 'afternoon', label: 'Afternoon' },
                  { id: 'golden', label: 'Golden hour' },
                ] as const).map((opt) => {
                  const active = preferredTime === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPreferredTime(opt.id)}
                      aria-pressed={active}
                      className="cursor-pointer rounded-full px-4 h-[36px] text-[12.5px] font-medium border transition-colors"
                      style={{
                        background: active ? 'var(--cream)' : 'transparent',
                        color: active ? '#16120e' : 'rgba(239, 233, 223, 0.85)',
                        borderColor: active ? 'var(--cream)' : 'rgba(239, 233, 223, 0.22)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </fieldset>

              {submitError && (
                <p role="alert" className="text-[12px]" style={{ color: '#f29e86' }}>
                  {submitError}
                </p>
              )}

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="cursor-pointer mt-1 w-full h-[46px] rounded-full flex items-center justify-center gap-2.5 text-[13.5px] font-semibold transition-transform active:scale-[0.98] disabled:opacity-60"
                style={{
                  background: 'var(--cream)',
                  color: '#16120e',
                }}
              >
                <span>{isSubmitting ? 'Preparing preview…' : BRAND.booking.cta}</span>
                <ArrowRight size={15} />
              </button>

              <p className="text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
                {BRAND.booking.footerNote}
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
