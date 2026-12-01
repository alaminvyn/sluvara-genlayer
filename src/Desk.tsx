import { useEffect, useRef, useState } from 'react';
import { createTransactionKit, type PolicyQuote, type SubmitInput } from '@genlayer/transaction-kit';
import { assert, currentFacility, deliveryProof, snapshot, statusOf, studionet, type FacilityConfig, type FacilityState, type Snapshot } from './chain.ts';
import { CHAIN_ID, gen, isAddress, isTx, parseUnits, quoteCurrent, sameAddress, sameWallet, short, stringify,
  txLink, units, verifyQuote, walletContext, type Hex, type WalletContext } from './domain.ts';
import { guardWalletSend, observeWallets, requestWalletAccess, requireWalletPermission, walletErrorCode, type WalletOption } from './wallet.ts';

type Review = { quote: PolicyQuote; tx: SubmitInput; issued: number; wallet: WalletContext; amount: bigint; recipient: Hex; request: string };
type Pending = { parent?: Hex; before: Snapshot; amount: string; status: string; send?: Hex };

export function AllocationDesk({ address, config, state, online, onSettled }: { address: Hex; config: FacilityConfig;
  state: FacilityState; online: boolean; onSettled: () => void }) {
  const storageKey = 'sluvara-desk:' + address;
  const [wallets, setWallets] = useState<WalletOption[]>([]);
  const [providerId, setProviderId] = useState('');
  const provider = wallets.find(option => option.id === providerId)?.provider;
  const [wallet, setWallet] = useState<WalletContext | null>(null);
  const [recipient, setRecipient] = useState<Hex>(config.recipients[0]);
  const [input, setInput] = useState('');
  const [review, setReview] = useState<Review | null>(null);
  const [pending, setPending] = useState<Pending | null>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { return null; }
  });
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const allowed = Boolean(online && wallet?.chain === CHAIN_ID && sameAddress(wallet.account, config.allocator));
  const available = BigInt(state.available);
  const formReady = allowed && state.funded && !state.restriction && !state.review_required && available > 0n;
  const amount = parseUnits(input);
  const pendingUnresolved = pending && !pending.send && pending.status !== 'Rejected';

  useEffect(() => observeWallets(window, setWallets), []);
  useEffect(() => {
    const invalidate = () => { setWallet(null); setReview(null); };
    provider?.on?.('accountsChanged', invalidate);
    provider?.on?.('chainChanged', invalidate);
    return () => {
      provider?.removeListener?.('accountsChanged', invalidate);
      provider?.removeListener?.('chainChanged', invalidate);
    };
  }, [provider]);

  async function task(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try { await action(); }
    catch (error) { setStatus(error instanceof Error ? error.message : String(error)); }
    finally { locked.current = false; setBusy(false); }
  }

  function remember(entry: Pending | null) {
    setPending(entry ? { ...entry } : null);
    if (entry) localStorage.setItem(storageKey, stringify(entry));
    else localStorage.removeItem(storageKey);
  }

  async function build(wallet: WalletContext, value: bigint, target: Hex, request: string): Promise<SubmitInput> {
    const live = await currentFacility(address);
    assert(sameAddress(live.config.allocator, wallet.account) && live.config.recipients.some(item => sameAddress(item, target)),
      'The finalized contract does not authorize this account or recipient');
    assert(live.state.funded && !live.state.restriction && !live.state.review_required && value <= BigInt(live.state.available)
      && value <= BigInt(live.state.native_balance), 'Finalized spendable capacity is below the request');
    return { kind: 'write', address, method: 'allocate',
      args: [live.config.facility, live.config.incident, BigInt(live.state.generation), request, target, value] };
  }

  function check(entry = pending) {
    if (!entry?.parent) return;
    const parent = entry.parent;
    void task(async () => {
      const observed = await statusOf(parent);
      if (observed.name !== 'FINALIZED') {
        remember({ ...entry, status: observed.name }); return;
      }
      if (!observed.successful) {
        remember({ ...entry, status: 'Rejected' }); onSettled(); return;
      }
      remember({ ...entry, status: 'Parent finalized · settlement pending' });
      const after = await snapshot(address, entry.before.recipient);
      const proof = await deliveryProof(entry.before, parent, BigInt(entry.amount), after);
      if (proof) {
        remember({ ...entry, status: 'Confirmed delivery', send: proof.id });
        onSettled();
      }
    });
  }

  function connectWallet() {
    void task(async () => {
      assert(provider, 'Choose a wallet provider');
      const context = await requestWalletAccess(provider, true);
      setWallet(context);
      setReview(null);
      setStatus(context.chain !== CHAIN_ID ? 'Select Hosted Studionet in the wallet.'
        : sameAddress(context.account, config.allocator) ? 'Allocator connected.' : 'This wallet has read-only access to the facility.');
    });
  }

  function prepare() {
    void task(async () => {
      assert(provider && wallet && formReady && amount && amount <= available && !pendingUnresolved, 'Enter an authorized amount within capacity');
      assert(sameWallet(await walletContext(provider), wallet), 'Reconnect the changed wallet');
      const request = 'desk-' + crypto.randomUUID();
      const tx = await build(wallet, amount, recipient, request);
      const kit = createTransactionKit({ chain: studionet, provider, account: wallet.account });
      const quote = await kit.estimate({ preset: 'low', userValue: 0n }, tx);
      assert(verifyQuote(quote, 0n), 'Fee quote exceeds the configured limit or could not be verified');
      setReview({ quote, tx, issued: Date.now(), wallet, amount, recipient, request });
      setStatus('Review the amount, recipient, and fee before signing.');
    });
  }

  function submit() {
    void task(async () => {
      const selection = review;
      setReview(null);
      assert(selection && provider && formReady && !pendingUnresolved && quoteCurrent(selection.issued), 'Request a fresh fee quote');
      assert(sameWallet(await walletContext(provider), selection.wallet), 'Wallet account or network changed');
      assert(selection.amount === amount && sameAddress(selection.recipient, recipient), 'Allocation parameters changed');
      const tx = await build(selection.wallet, selection.amount, selection.recipient, selection.request);
      assert(stringify(tx) === stringify(selection.tx), 'Policy generation or allocation changed. Request a new quote.');
      assert(isAddress(studionet.consensusMainContract?.address), 'Unknown Studio consensus entry point');
      await requireWalletPermission(provider);
      const entry: Pending = { amount: selection.amount.toString(), before: await snapshot(address, selection.recipient), status: 'Awaiting wallet signature' };
      const guarded = guardWalletSend({ provider, wallet: selection.wallet, destination: studionet.consensusMainContract.address,
        expectedValue: selection.quote.total, permitted: () => quoteCurrent(selection.issued),
        beforeForward: async () => remember(entry),
        broadcast: hash => { entry.parent = hash; remember(entry); },
      });
      const kit = createTransactionKit({ chain: studionet, provider: guarded, account: selection.wallet.account });
      const fresh = await kit.estimate({ preset: 'low', userValue: 0n }, tx);
      assert(verifyQuote(fresh, 0n) && fresh.feeValue === selection.quote.feeValue
        && stringify(fresh.distribution) === stringify(selection.quote.distribution), 'The fee changed. Request a new quote.');
      try {
        const result = await kit.submit(fresh, tx);
        assert(isTx(result.genlayerTxId), 'No transaction ID returned. Inspect wallet activity before trying again.');
        entry.parent = result.genlayerTxId;
        entry.status = 'Submitted';
        remember(entry);
        setTimeout(() => check(entry), 4_000);
      } catch (error) {
        if (walletErrorCode(error) === 4001 && !entry.parent) remember(null);
        throw error;
      }
    });
  }

  return <section className="desk surface" aria-labelledby="desk-title">
    <div className="section-label">Allocation desk</div>
    <h2 id="desk-title">Request a release.</h2>
    <p>Only the authorized facility wallet can commit funds. Releases follow the finalized ceiling and fixed allowlist.</p>
    {online && <div className="wallet-row">
      <label>Wallet provider<select value={providerId} disabled={busy} onChange={event => {
        setProviderId(event.target.value); setWallet(null); setReview(null);
      }}><option value="">{wallets.length ? 'Choose a provider' : 'No wallet detected'}</option>
        {wallets.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
      </select></label>
      <button type="button" className="button secondary" disabled={!provider || busy} onClick={connectWallet}>{wallet ? 'Reauthorize' : 'Connect wallet'}</button>
    </div>}
    {wallet && <p className="mono quiet">{short(wallet.account)} · {wallet.chain === CHAIN_ID ? 'Hosted Studionet' : `Chain ${wallet.chain}`}</p>}
    {!online && <p className="inline-note">Live facility unavailable. Allocation controls are offline.</p>}
    {allowed && !formReady && <p className="inline-note">{state.restriction ? 'Guardian restriction active. New releases are paused.' : `Available capacity is ${units(available)} units.`}</p>}
    {formReady && <div className="desk-form">
      <label>Allowlisted recipient<select value={recipient} disabled={busy || Boolean(pendingUnresolved)} onChange={event => { setRecipient(event.target.value as Hex); setReview(null); }}>
        {config.recipients.map(item => <option key={item} value={item}>{short(item)}</option>)}
      </select></label>
      <label>Amount in units<input inputMode="decimal" placeholder="0" value={input} disabled={busy || Boolean(pendingUnresolved)}
        onChange={event => { setInput(event.target.value); setReview(null); }} /></label>
      <button type="button" className="button primary" disabled={!amount || amount > available || busy || Boolean(pendingUnresolved)} onClick={prepare}>Review fee</button>
      {amount !== null && amount > available && <p className="error-text">The request exceeds available capacity.</p>}
    </div>}
    {review && <div className="inline-note">
      <strong>{units(review.amount)} units to {short(review.recipient)}</strong>
      <p>Principal attached 0 GEN · Protocol deposit {gen(review.quote.feeValue)} GEN</p>
      <p>Execution budget {gen(review.quote.breakdown.executionBudget)} GEN · Messages {gen(review.quote.breakdown.messageFees)} GEN</p>
      <button type="button" className="button primary" onClick={submit} disabled={busy}>Open wallet to sign</button>
    </div>}
    {status && <p role="status" className="inline-note">{status}</p>}
    {pending && <p className="inline-note"><strong>{pending.status}</strong>{pending.parent && <> · <a href={txLink(pending.parent)}>Allocation receipt</a></>}
      {pending.send && <> · <a href={txLink(pending.send)}>Credited SEND</a></>}
      {pending.parent && pendingUnresolved && <> · <button type="button" className="text-button" onClick={() => check()} disabled={busy}>Check settlement</button></>}</p>}
  </section>;
}
