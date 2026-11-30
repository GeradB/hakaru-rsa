/**
 * Server copy of shared/membershipPricing.js — Azure deploys server/ only.
 * Keep in sync with ../shared/membershipPricing.js
 *
 * Half-price seasonal promo is permanently disabled (ended 30 Nov 2026 NZ).
 * New applications (not renewals) add a $10 joining fee per applicant.
 */

export const BASE_MEMBERSHIP_FEES = Object.freeze({
  'Returned & Service': 40,
  'Associate (Non-Military)': 40,
  'Youth (Under 18)': 10,
  'Over 80s': 10,
  'Over 90s': 0,
  'Life Member': 0,
});

/** $10 joining fee charged once per new member on online applications (not renewals). */
export const JOINING_FEE_PER_MEMBER = 10;

export const NZ_TIME_ZONE = 'Pacific/Auckland';

function roundMoney(n) {
  return Math.round(Number(n) * 100) / 100;
}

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

export function getMembershipFee(membershipType, _now = new Date()) {
  return getBaseMembershipFee(membershipType);
}

export function getMembershipFees(_now = new Date()) {
  const out = {};
  for (const type of Object.keys(BASE_MEMBERSHIP_FEES)) {
    out[type] = getMembershipFee(type);
  }
  return out;
}

export function getApplicantCount(formData = {}) {
  return Boolean(formData.fullName2 && String(formData.fullName2).trim()) ? 2 : 1;
}

export function getMembershipPortion(formData = {}, now = new Date()) {
  const type = formData.membershipType || '';
  const unit = getMembershipFee(type, now);
  return roundMoney(unit * getApplicantCount(formData));
}

/**
 * Joining fee for new online applications only.
 * @param {{ isRenewal?: boolean }} [options]
 */
export function getJoiningFee(formData = {}, { isRenewal = false } = {}) {
  if (isRenewal) return 0;
  if (!(formData.membershipType && String(formData.membershipType).trim())) return 0;
  return roundMoney(JOINING_FEE_PER_MEMBER * getApplicantCount(formData));
}

/**
 * Expected charge for membership/renewal fee schedule (membership + joining when applicable).
 * @param {{ isRenewal?: boolean }} [options] — set isRenewal:true to skip joining fee
 */
export function getExpectedMembershipFee(formData = {}, now = new Date(), options = {}) {
  const membership = getMembershipPortion(formData, now);
  const joining = getJoiningFee(formData, options);
  return roundMoney(membership + joining);
}

export function getPricingSnapshot(now = new Date()) {
  return {
    promoActive: false,
    promo: null,
    joiningFeePerMember: JOINING_FEE_PER_MEMBER,
    baseFees: { ...BASE_MEMBERSHIP_FEES },
    fees: getMembershipFees(now),
  };
}

/**
 * Returns an Error with statusCode if submitted fee does not match schedule.
 * For renewals pass options.isRenewal = true (no joining fee).
 * submittedFee should be the full expected membership charge (membership + joining).
 */
export function assertSubmittedFeeMatchesSchedule(formData, submittedFee, now = new Date(), options = {}) {
  const expected = getExpectedMembershipFee(formData, now, options);
  const got = Number(submittedFee);
  if (!Number.isFinite(got) || Math.abs(got - expected) > 0.02) {
    const err = new Error(
      `Membership fee mismatch: expected $${expected.toFixed(2)} for ${formData?.membershipType || 'unknown type'}`,
    );
    err.statusCode = 400;
    err.expectedFee = expected;
    return err;
  }
  return null;
}
