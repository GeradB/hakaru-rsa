/**
 * Membership / renewal fee schedule (NZD).
 * Half-price seasonal promo is permanently disabled (ended 30 Nov 2026 NZ).
 * AGM fee increase: Returned & Service / Associate are $50/year.
 * Life Member is not offered on online new applications (still valid for renewals/legacy).
 */

export const BASE_MEMBERSHIP_FEES = Object.freeze({
  'Returned & Service': 50,
  'Associate (Non-Military)': 50,
  'Youth (Under 18)': 10,
  'Over 80s': 10,
  'Over 90s': 0,
  'Life Member': 0,
});

/** Types selectable on the online NEW membership application form. */
export const ONLINE_APPLICATION_MEMBERSHIP_TYPES = Object.freeze(
  Object.keys(BASE_MEMBERSHIP_FEES).filter((type) => type !== 'Life Member'),
);

export const NZ_TIME_ZONE = 'Pacific/Auckland';

function roundMoney(n) {
  return Math.round(Number(n) * 100) / 100;
}

/** @returns {{ year: number, month: number, day: number }} month 1–12 */
export function getNzDateParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-NZ', {
    timeZone: NZ_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now);

  const num = (type) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: num('year'),
    month: num('month'),
    day: num('day'),
  };
}

/**
 * Half-price promo permanently disabled — always false.
 * Kept so call sites do not break; do not re-enable via date logic.
 */
export function isHalfPricePromoActive(_now = new Date()) {
  return false;
}

export function getBaseMembershipFee(membershipType) {
  const base = BASE_MEMBERSHIP_FEES[membershipType];
  return Number.isFinite(base) ? base : 0;
}

/** Fee for a membership type (standard schedule; promo disabled). */
export function getMembershipFee(membershipType, _now = new Date()) {
  return getBaseMembershipFee(membershipType);
}

/** Map of type → current fee (includes Life Member for renewals/legacy). */
export function getMembershipFees(_now = new Date()) {
  const out = {};
  for (const type of Object.keys(BASE_MEMBERSHIP_FEES)) {
    out[type] = getMembershipFee(type);
  }
  return out;
}

/** Fees for online NEW applications only (excludes Life Member). */
export function getOnlineApplicationFees(now = new Date()) {
  const out = {};
  for (const type of ONLINE_APPLICATION_MEMBERSHIP_TYPES) {
    out[type] = getMembershipFee(type, now);
  }
  return out;
}

/** 1 for single, 2 when joint (fullName2 present). */
export function getApplicantCount(formData = {}) {
  return Boolean(formData.fullName2 && String(formData.fullName2).trim()) ? 2 : 1;
}

/**
 * Expected membership/renewal fee for a form payload.
 * Joint applications (fullName2) pay 2× the selected type fee.
 */
export function getExpectedMembershipFee(formData = {}, now = new Date()) {
  const type = formData.membershipType || '';
  const unit = getMembershipFee(type, now);
  return roundMoney(unit * getApplicantCount(formData));
}

/** Alias used by some call sites that previously split membership vs admin. */
export function getMembershipPortion(formData = {}, now = new Date()) {
  return getExpectedMembershipFee(formData, now);
}

/**
 * Map public Membership-page card names (CMS) → schedule keys.
 * Used to derive displayed yearly totals from the pricing schedule.
 */
export const PUBLIC_MEMBERSHIP_TYPE_ALIASES = Object.freeze({
  'RSA Member': 'Returned & Service',
  'Returned & Service': 'Returned & Service',
  'Associate Member': 'Associate (Non-Military)',
  'Associate (Non-Military)': 'Associate (Non-Military)',
  Youth: 'Youth (Under 18)',
  'Youth (Under 18)': 'Youth (Under 18)',
  'Over 80s': 'Over 80s',
  'Over 90s': 'Over 90s',
  'Life Member': 'Life Member',
});

/**
 * Yearly price label for a public card / schedule type.
 * @returns {string|null} e.g. "$50/year", "Free", or null if type is unknown
 */
export function getPublicYearlyPriceLabel(typeName) {
  const key = PUBLIC_MEMBERSHIP_TYPE_ALIASES[typeName] || typeName;
  if (!Object.prototype.hasOwnProperty.call(BASE_MEMBERSHIP_FEES, key)) return null;
  const total = getMembershipFee(key);
  if (total <= 0) return 'Free';
  return `$${total}/year`;
}

export function getPricingSnapshot(now = new Date()) {
  return {
    promoActive: false,
    promo: null,
    onlineApplicationTypes: [...ONLINE_APPLICATION_MEMBERSHIP_TYPES],
    baseFees: { ...BASE_MEMBERSHIP_FEES },
    fees: getMembershipFees(now),
  };
}
