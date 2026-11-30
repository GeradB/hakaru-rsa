import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getMembershipFee,
  getMembershipPortion,
  getAdminFee,
  getJoiningFee,
  getExpectedMembershipFee,
  getOnlineApplicationFees,
  getPricingSnapshot,
  getPublicYearlyPriceLabel,
  isHalfPricePromoActive,
  assertSubmittedFeeMatchesSchedule,
  assertNewOnlineApplicationType,
  ADMIN_FEE_PER_MEMBER,
  ADMIN_FEE_LABEL,
  BASE_MEMBERSHIP_FEES,
  ONLINE_APPLICATION_MEMBERSHIP_TYPES,
} from './membershipPricing.js';

function nzDate(year, month, day, hour = 12) {
  // Build a UTC instant that is the given civil date at midday in NZ (approx; DST-safe enough for month/day tests)
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00+13:00`;
  return new Date(iso);
}

describe('half-price promo (permanently disabled)', () => {
  it('is inactive on former promo dates (Oct–1 Dec)', () => {
    assert.equal(isHalfPricePromoActive(nzDate(2026, 10, 1)), false);
    assert.equal(isHalfPricePromoActive(nzDate(2026, 11, 15)), false);
    assert.equal(isHalfPricePromoActive(nzDate(2026, 11, 30)), false);
    assert.equal(isHalfPricePromoActive(nzDate(2026, 12, 1)), false);
  });

  it('is inactive outside the former window too', () => {
    assert.equal(isHalfPricePromoActive(nzDate(2026, 9, 30)), false);
    assert.equal(isHalfPricePromoActive(nzDate(2026, 12, 2)), false);
    assert.equal(isHalfPricePromoActive(nzDate(2027, 10, 15)), false);
  });
});

describe('standard membership fees', () => {
  it('matches the published schedule on any date', () => {
    const d = nzDate(2026, 11, 30);
    assert.equal(getMembershipFee('Returned & Service', d), 40);
    assert.equal(getMembershipFee('Associate (Non-Military)', d), 40);
    assert.equal(getMembershipFee('Youth (Under 18)', d), 10);
    assert.equal(getMembershipFee('Over 80s', d), 10);
    assert.equal(getMembershipFee('Over 90s', d), 0);
    assert.equal(getMembershipFee('Life Member', d), 0);
  });

  it('exposes BASE_MEMBERSHIP_FEES matching the schedule', () => {
    assert.equal(BASE_MEMBERSHIP_FEES['Returned & Service'], 40);
    assert.equal(BASE_MEMBERSHIP_FEES['Associate (Non-Military)'], 40);
    assert.equal(BASE_MEMBERSHIP_FEES['Youth (Under 18)'], 10);
    assert.equal(BASE_MEMBERSHIP_FEES['Over 80s'], 10);
    assert.equal(BASE_MEMBERSHIP_FEES['Over 90s'], 0);
    assert.equal(BASE_MEMBERSHIP_FEES['Life Member'], 0);
  });
});

describe('admin fee on new applications', () => {
  it('charges $10 for a single new applicant with a paid type', () => {
    const form = { membershipType: 'Returned & Service' };
    assert.equal(ADMIN_FEE_PER_MEMBER, 10);
    assert.equal(ADMIN_FEE_LABEL, 'Admin fee');
    assert.equal(getAdminFee(form), 10);
    assert.equal(getJoiningFee(form), 10);
    assert.equal(getMembershipPortion(form), 40);
    assert.equal(getExpectedMembershipFee(form), 50);
  });

  it('charges $20 admin fee for a joint new application (two members)', () => {
    const form = {
      membershipType: 'Associate (Non-Military)',
      fullName2: 'Jane Doe',
    };
    assert.equal(getAdminFee(form), 20);
    assert.equal(getMembershipPortion(form), 80);
    assert.equal(getExpectedMembershipFee(form), 100);
  });

  it('keeps $0 types completely free (no admin fee)', () => {
    assert.equal(getAdminFee({ membershipType: 'Over 90s' }), 0);
    assert.equal(getExpectedMembershipFee({ membershipType: 'Over 90s' }), 0);
    assert.equal(getAdminFee({ membershipType: 'Life Member' }), 0);
    assert.equal(getExpectedMembershipFee({ membershipType: 'Life Member' }), 0);
  });

  it('joint Over 90s stays $0 (no admin fee)', () => {
    const form = { membershipType: 'Over 90s', fullName2: 'Partner' };
    assert.equal(getAdminFee(form), 0);
    assert.equal(getMembershipPortion(form), 0);
    assert.equal(getExpectedMembershipFee(form), 0);
  });

  it('still charges admin fee on Youth / Over 80s (non-zero fee types)', () => {
    assert.equal(getExpectedMembershipFee({ membershipType: 'Youth (Under 18)' }), 20);
    assert.equal(getExpectedMembershipFee({ membershipType: 'Over 80s' }), 20);
  });
});

describe('admin fee on renewals', () => {
  it('charges $10 admin fee on a single paid-type renewal', () => {
    const form = { membershipType: 'Returned & Service' };
    assert.equal(getAdminFee(form), 10);
    assert.equal(getExpectedMembershipFee(form), 50);
  });

  it('charges $20 admin fee for a joint renewal (two members)', () => {
    const form = {
      membershipType: 'Associate (Non-Military)',
      fullName2: 'Jane Doe',
    };
    assert.equal(getAdminFee(form), 20);
    assert.equal(getExpectedMembershipFee(form), 100);
  });

  it('Youth renewal is membership + admin', () => {
    assert.equal(getExpectedMembershipFee({ membershipType: 'Youth (Under 18)' }), 20);
  });

  it('Over 90s and Life Member renewals stay free', () => {
    assert.equal(getExpectedMembershipFee({ membershipType: 'Over 90s' }), 0);
    assert.equal(getExpectedMembershipFee({ membershipType: 'Life Member' }), 0);
  });
});

describe('online application types', () => {
  it('excludes Life Member from online new-application types', () => {
    assert.ok(!ONLINE_APPLICATION_MEMBERSHIP_TYPES.includes('Life Member'));
    assert.ok(ONLINE_APPLICATION_MEMBERSHIP_TYPES.includes('Over 90s'));
    assert.ok(ONLINE_APPLICATION_MEMBERSHIP_TYPES.includes('Returned & Service'));
    const fees = getOnlineApplicationFees();
    assert.equal(fees['Life Member'], undefined);
    assert.equal(fees['Over 90s'], 0);
  });

  it('rejects Life Member on new online applications', () => {
    const err = assertNewOnlineApplicationType({ membershipType: 'Life Member' });
    assert.ok(err);
    assert.equal(err.statusCode, 400);
  });

  it('allows other types on new online applications', () => {
    assert.equal(assertNewOnlineApplicationType({ membershipType: 'Over 90s' }), null);
    assert.equal(assertNewOnlineApplicationType({ membershipType: 'Returned & Service' }), null);
  });
});

describe('pricing snapshot', () => {
  it('exposes admin fee amount and label', () => {
    const snap = getPricingSnapshot();
    assert.equal(snap.adminFeePerMember, 10);
    assert.equal(snap.adminFeeLabel, 'Admin fee');
    assert.equal(snap.joiningFeePerMember, 10);
    assert.equal(snap.promoActive, false);
  });
});

describe('public membership card prices', () => {
  it('shows totals including admin fee for paid CMS card names', () => {
    assert.equal(getPublicYearlyPriceLabel('RSA Member'), '$50/year');
    assert.equal(getPublicYearlyPriceLabel('Associate Member'), '$50/year');
    assert.equal(getPublicYearlyPriceLabel('Youth (Under 18)'), '$20/year');
    assert.equal(getPublicYearlyPriceLabel('Over 80s'), '$20/year');
  });

  it('keeps free types free', () => {
    assert.equal(getPublicYearlyPriceLabel('Over 90s'), 'Free');
    assert.equal(getPublicYearlyPriceLabel('Life Member'), 'Free');
  });
});

describe('assertSubmittedFeeMatchesSchedule', () => {
  it('accepts matching new-application fee (membership + admin)', () => {
    const err = assertSubmittedFeeMatchesSchedule(
      { membershipType: 'Returned & Service' },
      50,
    );
    assert.equal(err, null);
  });

  it('accepts matching joint fee', () => {
    const err = assertSubmittedFeeMatchesSchedule(
      { membershipType: 'Associate (Non-Military)', fullName2: 'Jane Doe' },
      100,
    );
    assert.equal(err, null);
  });

  it('accepts $0 for joint Over 90s', () => {
    const err = assertSubmittedFeeMatchesSchedule(
      { membershipType: 'Over 90s', fullName2: 'Partner' },
      0,
    );
    assert.equal(err, null);
  });

  it('rejects fee that omits admin fee', () => {
    const err = assertSubmittedFeeMatchesSchedule(
      { membershipType: 'Returned & Service' },
      40,
    );
    assert.ok(err);
    assert.equal(err.statusCode, 400);
    assert.equal(err.expectedFee, 50);
  });

  it('accepts renewal fee that includes admin fee', () => {
    const err = assertSubmittedFeeMatchesSchedule(
      { membershipType: 'Returned & Service' },
      50,
    );
    assert.equal(err, null);
  });

  it('rejects renewal fee that omits admin fee', () => {
    const err = assertSubmittedFeeMatchesSchedule(
      { membershipType: 'Youth (Under 18)' },
      10,
    );
    assert.ok(err);
    assert.equal(err.statusCode, 400);
    assert.equal(err.expectedFee, 20);
  });
});
