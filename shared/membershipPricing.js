/**
 * Membership / renewal fee schedule (NZD).
 * Half-price seasonal promo is permanently disabled (ended 30 Nov 2026 NZ).
 * Online applications and renewals add a $10 admin fee per member when the
 * membership type has a non-zero fee. $0 types (Over 90s, Life Member) stay free.
 * Life Member is not offered on online new applications (still valid for renewals/legacy).
 */

export const BASE_MEMBERSHIP_FEES = Object.freeze({
  'Returned & Service': 40,
  'Associate (Non-Military)': 40,
  'Youth (Under 18)': 10,
  'Over 80s': 10,
  'Over 90s': 0,
  'Life Member': 0,
});

/** Types selectable on the online NEW membership application form. */
export const ONLINE_APPLICATION_MEMBERSHIP_TYPES = Object.freeze(
  Object.keys(BASE_MEMBERSHIP_FEES).filter((type) => type !== 'Life Member'),
);

/** $10 admin fee per member on online applications and renewals (when type fee > 0). */
export const ADMIN_FEE_PER_MEMBER = 10;

/** Display label used on forms, emails, and pricing API (apps + renewals). */
export const ADMIN_FEE_LABEL = 'Admin fee';

/** @deprecated Use ADMIN_FEE_PER_MEMBER — same value, kept for older call sites. */
export const JOINING_FEE_PER_MEMBER = ADMIN_FEE_PER_MEMBER;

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
 * Membership portion only (type fee × applicants). No admin fee.
 */
export function getMembershipPortion(formData = {}, now = new Date()) {
  const type = formData.membershipType || '';
  const unit = getMembershipFee(type, now);
  return roundMoney(unit * getApplicantCount(formData));
}

/**
 * Admin fee for online applications and renewals.
 * Charged only when the membership type has a non-zero unit fee ($0 types stay free).
 * Joint (fullName2) = 2×. Applies equally to renewals.
 */
export function getAdminFee(formData = {}) {
  const type = formData.membershipType || '';
  if (!String(type).trim()) return 0;
  const unit = getMembershipFee(type);
  if (unit <= 0) return 0;
  return roundMoney(ADMIN_FEE_PER_MEMBER * getApplicantCount(formData));
}

/** @deprecated Use getAdminFee — same behaviour (now includes renewals). */
export function getJoiningFee(formData = {}, _options = {}) {
  return getAdminFee(formData);
}

/**
 * Expected charge (membership + admin fee when applicable).
 * Joint applications (fullName2) pay 2× the selected type fee (+ 2× admin fee).
 */
export function getExpectedMembershipFee(formData = {}, now = new Date(), _options = {}) {
  const membership = getMembershipPortion(formData, now);
  const admin = getAdminFee(formData);
  return roundMoney(membership + admin);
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
 * Yearly total for a public card / schedule type (membership + admin when applicable).
 * @returns {string|null} e.g. "$50/year", "Free", or null if type is unknown
 */
export function getPublicYearlyPriceLabel(typeName) {
  const key = PUBLIC_MEMBERSHIP_TYPE_ALIASES[typeName] || typeName;
  if (!Object.prototype.hasOwnProperty.call(BASE_MEMBERSHIP_FEES, key)) return null;
  const unit = getMembershipFee(key);
  const total = unit + (unit > 0 ? ADMIN_FEE_PER_MEMBER : 0);
  if (total <= 0) return 'Free';
  return `$${total}/year`;
}

export function getPricingSnapshot(now = new Date()) {
  return {
    promoActive: false,
    promo: null,
    adminFeePerMember: ADMIN_FEE_PER_MEMBER,
    adminFeeLabel: ADMIN_FEE_LABEL,
    /** Same amount as adminFeePerMember (compat alias). */
    joiningFeePerMember: ADMIN_FEE_PER_MEMBER,
    onlineApplicationTypes: [...ONLINE_APPLICATION_MEMBERSHIP_TYPES],
    baseFees: { ...BASE_MEMBERSHIP_FEES },
    fees: getMembershipFees(now),
  };
}
