const PRICE_URL = import.meta.env.VITE_PRICE_URL;

/** The fiat currencies of the price service, with the decimals of each (ISO 4217). */
export const CURRENCIES = [
  { code: 'ARS', decimals: 2 },
  { code: 'AUD', decimals: 2 },
  { code: 'BRL', decimals: 2 },
  { code: 'CAD', decimals: 2 },
  { code: 'CHF', decimals: 2 },
  { code: 'CNY', decimals: 2 },
  { code: 'EUR', decimals: 2 },
  { code: 'GBP', decimals: 2 },
  { code: 'IDR', decimals: 2 },
  { code: 'JPY', decimals: 0 },
  { code: 'NGN', decimals: 2 },
  { code: 'PHP', decimals: 2 },
  { code: 'RUB', decimals: 2 },
  { code: 'TRY', decimals: 2 },
  { code: 'UAH', decimals: 2 },
  { code: 'USD', decimals: 2 },
  { code: 'VND', decimals: 0 },
];

/**
 * @param {string} currency - one of CURRENCIES
 * @param {AbortSignal} signal
 * @returns {Promise<import('../amount.js').Rate | null>} null without a price service or without a price
 */
export async function rate(currency, signal) {
  if (!PRICE_URL) {
    return null;
  }
  const url = new URL('/api/v1/public/prices', PRICE_URL);
  url.searchParams.set('cryptoIds', 'monero@monero');
  url.searchParams.set('fiat', currency.toLowerCase());
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Price: HTTP ${response.status}`);
  }
  // Without a fresh price the service leaves out the crypto, and without data for the currency it gives 0.
  const [ticker] = await response.json();
  if (!ticker || !Number.isFinite(ticker.price) || ticker.price <= 0) {
    return null;
  }
  return {
    currency,
    price: ticker.price,
    decimals: CURRENCIES.find((item) => item.code === currency).decimals,
  };
}
