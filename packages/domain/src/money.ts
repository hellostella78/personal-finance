import type { Currency, Money } from "./types";

const CURRENCY_SCALE: Readonly<Record<Currency, number>> = { USD: 2 };
const CANONICAL_INTEGER = /^(0|-?[1-9]\d*)$/;
const CANONICAL_ABSOLUTE_INTEGER = /^(0|[1-9]\d*)$/;

export function assertCurrency(value: string): asserts value is Currency {
  if (value !== "USD") {
    throw new RangeError(`Unsupported currency: ${value}`);
  }
}

export function money(currency: Currency, minorUnits: bigint): Money {
  return Object.freeze({ currency, minorUnits });
}

export function zeroMoney(currency: Currency): Money {
  return money(currency, 0n);
}

export function absoluteMoney(currency: Currency, minorUnits: bigint): Money {
  if (minorUnits < 0n) {
    throw new RangeError("Absolute money cannot be negative");
  }
  return money(currency, minorUnits);
}

export function parseMinorUnits(value: string, currency: Currency, absolute = false): Money {
  const pattern = absolute ? CANONICAL_ABSOLUTE_INTEGER : CANONICAL_INTEGER;
  if (!pattern.test(value)) {
    throw new RangeError("Minor units must be a canonical integer string");
  }
  return absolute ? absoluteMoney(currency, BigInt(value)) : money(currency, BigInt(value));
}

/** Parse a decimal amount without ever converting through a JavaScript number. */
export function parseDecimalMoney(value: string, currency: Currency, absolute = false): Money {
  const scale = CURRENCY_SCALE[currency];
  const match = /^(-?)(0|[1-9]\d*)(?:\.(\d+))?$/.exec(value);
  if (!match) {
    throw new RangeError("Money must be a canonical decimal string");
  }
  const sign = match[1] === "-" ? -1n : 1n;
  const whole = match[2];
  if (whole === undefined) {
    throw new RangeError("Money requires whole-number digits");
  }
  const fraction = match[3] ?? "";
  if (fraction.length > scale) {
    throw new RangeError(`${currency} supports at most ${scale} decimal places`);
  }
  const units = BigInt(whole) * 10n ** BigInt(scale) + BigInt(fraction.padEnd(scale, "0") || "0");
  const signed = units * sign;
  if (absolute && signed < 0n) {
    throw new RangeError("Absolute money cannot be negative");
  }
  return money(currency, signed);
}

export function serializeMoney(value: Money): { currency: Currency; minorUnits: string } {
  return { currency: value.currency, minorUnits: value.minorUnits.toString() };
}

function assertSameCurrency(left: Money, right: Money): void {
  if (left.currency !== right.currency) {
    throw new RangeError("Cross-currency arithmetic is not supported");
  }
}

export function addMoney(left: Money, right: Money): Money {
  assertSameCurrency(left, right);
  return money(left.currency, left.minorUnits + right.minorUnits);
}

export function subtractMoney(left: Money, right: Money): Money {
  assertSameCurrency(left, right);
  return money(left.currency, left.minorUnits - right.minorUnits);
}

export function negateMoney(value: Money): Money {
  return money(value.currency, -value.minorUnits);
}

export function sumMoney(values: readonly Money[], currency: Currency): Money {
  return values.reduce((total, value) => addMoney(total, value), zeroMoney(currency));
}

/** Integer division rounded to the nearest integer, with halves away from zero. */
export function divideAndRound(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) {
    throw new RangeError("Cannot divide by zero");
  }
  const negative = numerator < 0n !== denominator < 0n;
  const absoluteNumerator = numerator < 0n ? -numerator : numerator;
  const absoluteDenominator = denominator < 0n ? -denominator : denominator;
  const quotient = absoluteNumerator / absoluteDenominator;
  const remainder = absoluteNumerator % absoluteDenominator;
  const rounded = remainder * 2n >= absoluteDenominator ? quotient + 1n : quotient;
  return negative ? -rounded : rounded;
}

export function ratioBasisPoints(numerator: bigint, denominator: bigint): bigint | null {
  return denominator === 0n ? null : divideAndRound(numerator * 10_000n, denominator);
}
