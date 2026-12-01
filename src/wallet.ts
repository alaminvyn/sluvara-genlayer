import { CHAIN_ID, isAddress, isTx, sameWallet, walletContext } from './domain.ts';
import type { Hex, WalletContext, WalletProvider } from './domain.ts';

export type WalletOption = { id: string; name: string; provider: WalletProvider };
type LegacyProvider = WalletProvider & {
  isMetaMask?: boolean;
  isBraveWallet?: boolean;
  providers?: LegacyProvider[];
};
type BrowserWallets = Window & { ethereum?: LegacyProvider };

function walletLike(value: unknown): value is WalletProvider {
  return typeof value === 'object' && value !== null && 'request' in value && typeof value.request === 'function';
}

export function observeWallets(browser: BrowserWallets, update: (wallets: WalletOption[]) => void) {
  const announced = new Map<string, WalletOption>();
  function announce(event: Event) {
    if (!(event instanceof CustomEvent)) return;
    const { info, provider } = event.detail ?? {};
    if (!walletLike(provider) || typeof info?.uuid !== 'string' || !/^[0-9a-f-]{36}$/i.test(info.uuid)
      || typeof info.name !== 'string' || !info.name.trim()) return;
    if ([...announced.values()].some((item) => item.provider === provider) || announced.has(info.uuid)) return;
    announced.set(info.uuid, { id: info.uuid, name: info.name.slice(0, 48), provider });
    update([...announced.values()]);
  }
  browser.addEventListener('eip6963:announceProvider', announce);
  browser.dispatchEvent(new Event('eip6963:requestProvider'));
  const fallback = browser.setTimeout(() => {
    if (announced.size) return;
    const ethereum = browser.ethereum;
    const candidates = Array.isArray(ethereum?.providers) && ethereum.providers.length
      ? ethereum.providers : ethereum ? [ethereum] : [];
    const providers = [...new Set(candidates.filter((item): item is LegacyProvider => walletLike(item)))];
    update(providers.map((provider, index) => ({
      id: `legacy-${index}`,
      name: provider.isBraveWallet ? 'Brave Wallet (legacy)'
        : provider.isMetaMask ? 'MetaMask (legacy)' : `Browser wallet ${index + 1}`,
      provider,
    })));
  }, 160);
  return () => {
    browser.removeEventListener('eip6963:announceProvider', announce);
    browser.clearTimeout(fallback);
  };
}

export function walletErrorCode(error: unknown): number | undefined {
  let candidate: unknown = error;
  for (let depth = 0; depth < 6 && typeof candidate === 'object' && candidate !== null; depth += 1) {
    if ('code' in candidate && typeof candidate.code === 'number'
      && [4001, 4100, 4200, 4902, -32601, -32002].includes(candidate.code)) return candidate.code;
    if ('name' in candidate && candidate.name === 'UnauthorizedProviderError') return 4100;
    const next = 'cause' in candidate ? candidate.cause : undefined;
    if (next === candidate) break;
    candidate = next;
  }
  if (error instanceof Error && /requested (?:method and\/or account|account and\/or method).*not been authorized/i.test(error.message)) return 4100;
  return undefined;
}

export async function requestWalletAccess(provider: WalletProvider, renew: boolean) {
  if (renew) {
    try {
      await provider.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] });
    } catch (error) {
      if (![4200, -32601].includes(walletErrorCode(error) ?? 0)) throw error;
      await provider.request({ method: 'eth_requestAccounts' });
    }
  } else {
    await provider.request({ method: 'eth_requestAccounts' });
  }
  const context = await walletContext(provider);
  if (!context) throw new Error('The wallet did not expose an authorized account.');
  return context;
}

export class WalletAccessError extends Error {
  readonly code = 4100;
}

export async function requireWalletPermission(provider: WalletProvider) {
  let permissions: unknown;
  try {
    permissions = await provider.request({ method: 'wallet_getPermissions' });
  } catch (error) {
    const code = walletErrorCode(error);
    if (code === 4100) throw new WalletAccessError('The wallet refused to read this site’s account grants.');
    if (code === 4200 || code === -32601) return;
    throw error;
  }
  if (!Array.isArray(permissions)) throw new Error('The wallet returned an unreadable account-grant response.');
  if (!permissions.some((item) => item?.parentCapability === 'eth_accounts')) {
    const capabilities = permissions.map((item) => item?.parentCapability).filter((value): value is string =>
      typeof value === 'string' && /^[a-z][a-zA-Z0-9:_-]{1,40}$/.test(value)).slice(0, 4);
    throw new WalletAccessError(capabilities.length ? `The wallet reported these grants: ${capabilities.join(', ')}. An Ethereum account grant is required.`
      : 'The wallet reported zero grants for this site.');
  }
}

type GuardOptions = {
  provider: WalletProvider;
  wallet: WalletContext;
  destination: Hex;
  expectedValue: bigint;
  permitted: () => boolean;
  beforeForward: () => Promise<void>;
  broadcast: (hash: Hex) => void;
};

export function guardWalletSend({ provider, wallet, destination, expectedValue, permitted, beforeForward, broadcast }: GuardOptions): WalletProvider {
  let forwarded = false;
  return {
    async request(args) {
      if (args.method === 'eth_call' || args.method === 'eth_accounts' || args.method === 'eth_chainId') {
        return provider.request(args);
      }
      if (args.method !== 'eth_sendTransaction' || forwarded || !permitted()) {
        throw new Error('Only one explicitly reviewed wallet transaction is permitted.');
      }
      const request = args.params?.[0] as { from?: unknown; to?: unknown; chainId?: unknown; value?: unknown } | undefined;
      if (!isAddress(request?.from) || !isAddress(request?.to)
        || request.from.toLowerCase() !== wallet.account.toLowerCase()
        || request.to.toLowerCase() !== destination.toLowerCase()
        || request.chainId !== '0xf22f' || wallet.chain !== CHAIN_ID
        || typeof request.value !== 'string' || !/^0x[0-9a-f]+$/i.test(request.value)
        || BigInt(request.value) !== expectedValue) {
        throw new Error('The SDK transaction does not match the reviewed account, network, and destination.');
      }
      const current = await walletContext(provider);
      if (!sameWallet(current, wallet) || !permitted() || forwarded) {
        throw new Error('The wallet changed after fee review. Request a fresh quote.');
      }
      forwarded = true;
      await beforeForward();
      const result = await provider.request(args);
      if (!isTx(result)) throw new Error('The wallet did not return a valid transaction ID. Inspect wallet activity before retrying.');
      broadcast(result);
      return result;
    },
  };
}
