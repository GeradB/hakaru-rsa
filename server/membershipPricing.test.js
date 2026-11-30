import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getMembershipFee,
  getExpectedMembershipFee,
  getOnlineApplicationFees,
  getPricingSnapshot,
  getPublicYearlyPriceLabel,
  isHalfPricePromoActive,
  assertSubmittedFeeMatchesSchedule,
  assertNewOnlineApplicationType,
  BASE_MEMBERSHIP_FEES,
  ONLINE_APPLICATION_MEMBERSHIP_TYPES,
} from './membershipPricing.js';

function nzDate(year, month, day, hour = 12) {
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:00:00+13:00`;
  return new Date(iso);
}

describe('half-price promo (permanently disabled)', () => {
  it('is inactive on any date', () => {
    assert.equal(isHalfPricePromoActive(nzDate(2026, 10, 1)), false);
    assert.equal(isHalfPricePromoActive(nzDate(2026, 11, 30)), false);
    assert.equal(isHalfPricePromoActive(nzDate(2027, 10, 15)), false);
  });
});

describe('standard membership fees (AGM schedule)', () => {
  it('matches the published schedule', () => {
    assert.equal(getMembershipFee('Returned & Service'), 50);
    assert.equal(getMembershipFee('Associate (Non-Military)'), 50);
    assert.equal(getMembershipFee('Youth (Under 18)'), 20);
    assert.equal(getMembershipFee('Over 80s'), 20);
    assert.equal(getMembershipFee('Over 90s'), 0);
    assert.equal(getMembershipFee('Life Member'), 0);
  });

  it('exposes BASE_MEMBERSHIP_FEES matching the schedule', () => {
    assert.equal(BASE_MEMBERSHIP_FEES['Returned & Service'], 50);
    assert.equal(BASE_MEMBERSHIP_FEES['Associate (Non-Military)'], 50);
    assert.equal(BASE_MEMBERSHIP_FEES['Youth (Under 18)'], 20);
    assert.equal(BASE_MEMBERSHIP_FEES['Over 80s'], 20);
    assert.equal(BASE_MEMBERSHIP_FEES['Over 90s'], 0);
    assert.equal(BASE_MEMBERSHIP_FEES['Life Member'], 0);
  });
});

describe('getExpectedMembershipFee', () => {
  it('charges full fee for a single applicant', () => {
    assert.equal(getExpectedMembershipFee({ membershipType: 'Returned & Service' }), 50);
    assert.equal(getExpectedMembershipFee({ membershipType: 'Youth (Under 18)' }), 20);
  });

  it('doubles for joint application', () => {
    assert.equal(
      getExpectedMembershipFee({
        membershipType: 'Associate (Non-Military)',
        fullName2: 'Jane Doe',
      }),
      100,
    );
  });

  it('keeps $0 types free (including joint Over 90s)', () => {
    assert.equal(getExpectedMembershipFee({ membershipType: 'Over 90s' }), 0);
    assert.equal(
      getExpectedMembershipFee({ membershipType: 'Over 90s', fullName2: 'Partner' }),
      0,
    );
    assert.equal(getExpectedMembershipFee({ membershipType: 'Life Member' }), 0);
  });
});

describe('online application types', () => {
  it('excludes Life Member from online new-application types', () => {
    assert.ok(!ONLINE_APPLICATION_MEMBERSHIP_TYPES.includes('Life Member'));
    assert.ok(ONLINE_APPLICATION_MEMBERSHIP_TYPES.includes('Over 90s'));
    const fees = getOnlineApplicationFees();
    assert.equal(fees['Life Member'], undefined);
    assert.equal(fees['Returned & Service'], 50);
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
  it('does not expose admin/joining fee fields', () => {
    const snap = getPricingSnapshot();
    assert.equal(snap.promoActive, false);
    assert.equal(snap.adminFeePerMember, undefined);
    assert.equal(snap.adminFeeLabel, undefined);
    assert.equal(snap.joiningFeePerMember, undefined);
    assert.equal(snap.fees['Returned & Service'], 50);
  });
});

describe('public membership card prices', () => {
  it('shows schedule fees for CMS card names', () => {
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
  it('accepts matching fee', () => {
    assert.equal(
      assertSubmittedFeeMatchesSchedule({ membershipType: 'Returned & Service' }, 50),
      null,
    );
  });

  it('accepts matching joint fee', () => {
    assert.equal(
      assertSubmittedFeeMatchesSchedule(
        { membershipType: 'Associate (Non-Military)', fullName2: 'Jane Doe' },
        100,
      ),
      null,
    );
  });

  it('rejects wrong fee', () => {
    const err = assertSubmittedFeeMatchesSchedule(
      { membershipType: 'Returned & Service' },
      40,
    );
    assert.ok(err);
    assert.equal(err.statusCode, 400);
    assert.equal(err.expectedFee, 50);
  });

  it('accepts $0 for Over 90s', () => {
    assert.equal(
      assertSubmittedFeeMatchesSchedule({ membershipType: 'Over 90s' }, 0),
      null,
    );
  });
});
