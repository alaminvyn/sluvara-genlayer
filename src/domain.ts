export type Hex = `0x${string}`;
export type WalletProvider = {
  request(input: { method: string; params?: unknown[] }): Promise<unknown>;
  on?(event: string, listener: (...args: unknown[]) => void): void;
  removeListener?(event: string, listener: (...args: unknown[]) => void): void;
};
export type WalletContext = { account: Hex; chain: number };
export type Stage = 'LOCKED' | 'LIMITED' | 'RESTORED';
export const CHAIN_ID = 61999;
export const SIGNER: Hex = '0xf6dBF59cCaA56D044c3e7Bb72a136B96C277d52B';
export const RECIPIENT: Hex = '0xD62c747bC929025ea2b337Da8dfFf8c95d84A265';
export const REPOSITORY = 'alaminvyn/sluvara-genlayer';
export const EXPLORER = 'https://explorer-studio.genlayer.com';
export const UNIT = 100_000_000_000n;
export const PRINCIPAL = 100n * UNIT;
export const MAX_FEE = 120_000_000_000_000_000n;
export const QUOTE_TTL = 90_000;
export const BPS = { LOCKED: 0, LIMITED: 2500, RESTORED: 10000 } as const;

export const isAddress = (value: unknown): value is Hex => typeof value === 'string' && /^0x[0-9a-f]{40}$/i.test(value);
export const isTx = (value: unknown): value is Hex => typeof value === 'string' && /^0x[0-9a-f]{64}$/i.test(value);
export const sameAddress = (left: unknown, right: unknown) => isAddress(left) && isAddress(right) && left.toLowerCase() === right.toLowerCase();
export const sameWallet = (left: WalletContext | null, right: WalletContext) => Boolean(left && left.chain === right.chain && sameAddress(left.account, right.account));
export const short = (value: string) => value.length > 16 ? `${value.slice(0, 9)}…${value.slice(-5)}` : value;
export const stringify = (value: unknown) => JSON.stringify(value, (_, item: unknown) => typeof item === 'bigint' ? item.toString() : item, 2);
export const txLink = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const addressLink = (address: string) => `${EXPLORER}/address/${address}`;

export async function walletContext(provider: WalletProvider): Promise<WalletContext | null> {
  const [accounts, chain] = await Promise.all([provider.request({ method: 'eth_accounts' }), provider.request({ method: 'eth_chainId' })]);
  if (!Array.isArray(accounts) || !isAddress(accounts[0]) || typeof chain !== 'string' || !/^0x[0-9a-f]+$/i.test(chain)) return null;
  return { account: accounts[0], chain: Number(chain) };
}

export function decimal(wei: bigint, denomination: bigint): string {
  const scale = denomination.toString().length - 1;
  const remainder = (wei % denomination).toString().padStart(scale, '0').replace(/0+$/, '');
  return `${wei / denomination}${remainder ? `.${remainder}` : ''}`;
}

export const units = (wei: bigint | string | number) => decimal(BigInt(wei), UNIT);
export const gen = (wei: bigint | string | number) => decimal(BigInt(wei), 10n ** 18n);

export function parseUnits(value: string): bigint | null {
  if (!/^[0-9]{1,20}(\.[0-9]{1,11})?$/.test(value)) return null;
  const [whole, fraction = ''] = value.split('.');
  const wei = BigInt(whole) * UNIT + BigInt(fraction.padEnd(11, '0'));
  return wei > 0n && wei <= 10n ** 30n ? wei : null;
}

export function verifyQuote(quote: { verification: { status: string }; feeValue: bigint; userValue: bigint; total: bigint },
                            userValue: bigint, ceiling = MAX_FEE) {
  return quote.verification.status === 'verified' && quote.feeValue >= 0n && quote.feeValue <= ceiling
    && quote.userValue === userValue && quote.total === userValue + quote.feeValue;
}

export function quoteCurrent(issued: number, now = Date.now()) {
  return issued <= now && now - issued <= QUOTE_TTL;
}

export async function sha256(value: string | ArrayBuffer): Promise<string> {
  const source = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', source))].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
