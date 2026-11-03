import assert from 'node:assert/strict';
import test from 'node:test';

import {
  GROUP,
  atomicToFiat,
  fiatToAtomic,
  formatFiat,
  formatXmr,
  parseFiat,
  parseXmr,
} from '../app/src/lib/amount.js';

const XMR = 10n ** 12n;
const usd = {
  currency: 'USD',
  price: 603.54,
  decimals: 2,
};
const jpy = {
  currency: 'JPY',
  price: 94830.57,
  decimals: 0,
};
const vnd = {
  currency: 'VND',
  price: 15873456.12,
  decimals: 0,
};
const tiny = {
  currency: 'USD',
  price: 0.000001,
  decimals: 2,
};

test('formatFiat shows the decimals of the rate', () => {
  assert.equal(formatFiat(atomicToFiat(XMR, usd), usd), '603.54 USD');
  assert.equal(formatFiat(atomicToFiat(XMR / 2n, usd), usd), '301.77 USD');
  assert.equal(formatFiat(atomicToFiat(1n, usd), usd), '0.00 USD');
  assert.equal(formatFiat(atomicToFiat(0n, usd), usd), '0.00 USD');
  assert.equal(formatFiat(atomicToFiat(XMR, { ...usd, price: 312.4 }), usd), '312.40 USD');
  assert.equal(formatFiat(atomicToFiat(XMR, jpy), jpy), `94${GROUP}831 JPY`);
  assert.equal(formatFiat(atomicToFiat(XMR, vnd), vnd), `15${GROUP}873${GROUP}456 VND`);
});

test('formatXmr groups the thousands of the whole part only', () => {
  assert.equal(formatXmr(1234567_000000000000n), `1${GROUP}234${GROUP}567`);
  assert.equal(formatXmr(1234567_123456789000n), `1${GROUP}234${GROUP}567.123456789`);
  assert.equal(formatXmr(1_000000000000n, { exact: true }), '1.000000000000');
  assert.equal(formatXmr(500n), '0.0000000005');
});

test('atomicToFiat keeps the digits of a large amount', () => {
  assert.equal(formatFiat(atomicToFiat(1234567890123456789n, usd), usd), `745${GROUP}111${GROUP}104.41 USD`);
});

test('fiatToAtomic rounds to the piconero', () => {
  assert.equal(fiatToAtomic(100, usd), 165689100971n);
  assert.equal(fiatToAtomic(0.01, usd), 16568910n);
  assert.equal(fiatToAtomic(1000, jpy), 10545122738n);
  assert.equal(fiatToAtomic(1, tiny), 10n ** 18n);
});

test('fiatToAtomic gives null beyond the number range', () => {
  assert.equal(fiatToAtomic(1e300, usd), null);
});

test('an amount typed in fiat converts back to the same fiat amount', () => {
  const rates = [
    usd,
    jpy,
    vnd,
    tiny,
  ];
  for (const rate of rates) {
    for (const fiat of [0, 1, 99, 100, 1234567, 10 ** 13]) {
      const back = atomicToFiat(fiatToAtomic(fiat, rate), rate);
      assert.equal(formatFiat(back, rate), formatFiat(fiat, rate), `${fiat} ${rate.currency} ${rate.price}`);
    }
  }
  for (const fiat of [0.01, 0.99, 1234567.89]) {
    assert.equal(formatFiat(atomicToFiat(fiatToAtomic(fiat, usd), usd), usd), formatFiat(fiat, usd));
  }
});

test('parseXmr', () => {
  assert.equal(parseXmr('1'), XMR);
  assert.equal(parseXmr('.5'), XMR / 2n);
  assert.equal(parseXmr('5.'), 5n * XMR);
  assert.equal(parseXmr('0.000000000001'), 1n);
  assert.equal(parseXmr('0.0000000000001'), null);
  assert.equal(parseXmr(''), null);
  assert.equal(parseXmr('.'), null);
  assert.equal(parseXmr('1e5'), null);
  assert.equal(parseXmr('1 000'), null);
});

test('parseFiat', () => {
  assert.equal(parseFiat('1', 2), 1);
  assert.equal(parseFiat('.5', 2), 0.5);
  assert.equal(parseFiat('5.', 2), 5);
  assert.equal(parseFiat('1.23', 2), 1.23);
  assert.equal(parseFiat('1.234', 2), null);
  assert.equal(parseFiat('1.2', 0), null);
  assert.equal(parseFiat('', 2), null);
  assert.equal(parseFiat('.', 2), null);
  assert.equal(parseFiat('1e5', 2), null);
  assert.equal(parseFiat('1 000', 2), null);
  assert.equal(parseFiat('9'.repeat(400), 2), null);
});
