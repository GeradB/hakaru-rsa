/** Fee amount display (promo strike-through retained for compatibility; unused while promo is off). */
export function FeeDisplay({ amount, baseAmount }) {
  const showStrike =
    Number.isFinite(baseAmount) &&
    Number.isFinite(amount) &&
    baseAmount > 0 &&
    amount < baseAmount;

  if (amount === 0) {
    return <span className="font-bold text-rsa-navy text-lg">Free</span>;
  }

  return (
    <span className="font-bold text-rsa-navy text-lg inline-flex items-baseline gap-2">
      {showStrike ? (
        <span className="text-sm font-semibold text-gray-400 line-through">
          ${Number(baseAmount).toFixed(2)}
        </span>
      ) : null}
      <span>${Number(amount).toFixed(2)}</span>
    </span>
  );
}

/** Half-price promo permanently disabled — always renders nothing. */
export default function MembershipPromoBanner() {
  return null;
}
