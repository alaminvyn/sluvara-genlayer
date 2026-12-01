import { createTransactionKit, type PolicyQuote, type SubmitInput } from '@genlayer/transaction-kit';
import source from '../contracts/sluvara.py';
import catalog from '../public/historical/index.json';
import { assert, callFrom, currentFacility, deliveryProof, finalizedReceipt, newHistory, readFinal, rpc,
  snapshot, statusOf, studionet, client, type Allocation, type Decision, type FacilityEvent,
  type StepRecord, type Verification } from '../src/chain.ts';
import { CHAIN_ID, EXPLORER, gen, isAddress, isTx, MAX_FEE, PRINCIPAL, RECIPIENT, REPOSITORY, sameAddress,
  sameWallet, sha256, SIGNER, stringify, UNIT, verifyQuote, quoteCurrent, walletContext, type Hex, type WalletContext } from '../src/domain.ts';
import { guardWalletSend, observeWallets, requestWalletAccess, requireWalletPermission, walletErrorCode, type WalletOption } from '../src/wallet.ts';

declare const OPERATOR_REVISION: string;
declare const OPERATOR_SOURCE_HASH: string;
declare const OPERATOR_PRIOR_DEPOSIT: string;
const plan = [
  { id: 'deploy', title: 'Deploy the recovery facility', method: 'deploy' },
  { id: 'fund', title: 'Fund 100 units · 0.00001 GEN', method: 'fund' },
  { id: 'locked', title: 'Review April 20 · LOCKED', method: 'review', key: 'apr20', expected: 'LOCKED' },
  { id: 'limited', title: 'Review May 14 · LIMITED', method: 'review', key: 'may14', expected: 'LIMITED' },
  { id: 'limited-delivery', title: 'Allocate 10 units · 0.000001 GEN', method: 'allocate', amount: 10n * UNIT },
  { id: 'over-cap', title: 'Test rejection of a 16-unit request', method: 'allocate', amount: 16n * UNIT, reject: true },
  { id: 'restored', title: 'Review May 27 · RESTORED', method: 'review', key: 'may27', expected: 'RESTORED' },
  { id: 'restored-delivery', title: 'Allocate 20 units · 0.000002 GEN', method: 'allocate', amount: 20n * UNIT },
  { id: 'downgrade', title: 'Restrict ceiling to LIMITED', method: 'restrict', key: 'LIMITED' },
  { id: 'ambiguous', title: 'Review conflicting recovery evidence', method: 'review', key: 'may27-review', expected: 'REVIEW' },
] as const;
type Action = typeof plan[number];
const storageKey = 'sluvara-production-review:' + OPERATOR_REVISION;
const state: Verification = JSON.parse(localStorage.getItem(storageKey) || '{}').schema === 1
  ? JSON.parse(localStorage.getItem(storageKey)!) : {
    schema: 1, chainId: CHAIN_ID, contract: null, sourceRevision: OPERATOR_REVISION,
    historicalRevision: OPERATOR_REVISION, sourceSha256: OPERATOR_SOURCE_HASH, steps: [],
  };
const providerInput = document.querySelector<HTMLSelectElement>('#wallet')!;
const connect = document.querySelector<HTMLButtonElement>('#connect')!;
const prepare = document.querySelector<HTMLButtonElement>('#prepare')!;
const sign = document.querySelector<HTMLButtonElement>('#sign')!;
const resume = document.querySelector<HTMLButtonElement>('#resume')!;
const quoteBox = document.querySelector<HTMLPreElement>('#quote')!;
const signal = document.querySelector<HTMLElement>('#status')!;
const timeline = document.querySelector<HTMLOListElement>('#steps')!;
let wallets: WalletOption[] = [];
let wallet: WalletContext | null = null;
let busy = false;
let prepared: { action: Action; tx: SubmitInput; quote: PolicyQuote; issued: number; wallet: WalletContext } | null = null;
let message = 'Choose MetaMask and connect your authorized account.';
let retries = 0;

function selected() { return wallets.find(item => item.id === providerInput.value); }
function index() { return state.steps.findIndex(step => !step.final) >= 0
  ? state.steps.findIndex(step => !step.final) : state.steps.length; }
function next() { return plan[index()]; }

function feeInput(action: Action, userValue: bigint) {
  return { preset: 'low' as const, userValue,
    ...(action.method === 'review' ? { overrides: { rotations: [1n, 0n] } } : {}) };
}

async function persist() {
  const body = stringify(state);
  localStorage.setItem(storageKey, body);
  const response = await fetch('/record', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  assert(response.ok, 'Local raw evidence capture failed');
}

function render() {
  const step = next();
  signal.textContent = message;
  prepare.textContent = step ? `Review fee · ${step.title}` : 'Run complete';
  prepare.disabled = busy || !wallet || !step || Boolean(state.steps[index()]);
  connect.disabled = busy || !selected();
  providerInput.disabled = busy;
  sign.disabled = busy || !prepared || Boolean(state.steps[index()]);
  resume.disabled = busy || !state.steps[index()]?.parent;
  timeline.replaceChildren(...plan.map((item, i) => {
    const el = document.createElement('li');
    const entry = state.steps[i];
    el.textContent = `${item.title} · ${entry?.final ? 'verified' : entry?.status || 'awaiting action'}`;
    if (entry?.parent) {
      const link = document.createElement('a');
      link.href = EXPLORER + '/tx/' + entry.parent;
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = ' Parent receipt';
      el.append(link);
    }
    if (entry?.delivery) {
      const link = document.createElement('a');
      link.href = EXPLORER + '/tx/' + entry.delivery.id;
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = ' Confirmed SEND';
      el.append(link);
    }
    return el;
  }));
}

async function lock(action: () => Promise<void>) {
  if (busy) return;
  busy = true;
  render();
  try { await action(); } catch (error) { message = error instanceof Error ? error.message : String(error); }
  finally { busy = false; render(); }
}

async function buildTx(action: Action): Promise<SubmitInput> {
  if (action.method === 'deploy') {
    assert(await sha256(source) === OPERATOR_SOURCE_HASH, 'Local source differs from the published approval');
    return { kind: 'deploy', code: source, leaderOnly: false, args: [
      catalog.incident, catalog.scope, REPOSITORY, OPERATOR_REVISION,
      catalog.packets.map(packet => `${packet.id}=${packet.sha256}`), PRINCIPAL, SIGNER, [RECIPIENT],
    ] };
  }
  const address = state.contract;
  assert(address, 'Verify deployment before the next operation');
  if (action.method === 'allocate') {
    const { state: live, config } = await currentFacility(address);
    assert(config.revision === OPERATOR_REVISION && live.funded && !live.restriction && !live.review_required, 'The finalized facility no longer permits this action');
    const expectedAvailable = action.id === 'limited-delivery' ? 25n * UNIT
      : action.id === 'over-cap' ? 15n * UNIT : 90n * UNIT;
    assert(BigInt(live.available) === expectedAvailable, 'Finalized capacity changed from the approved run');
    return { kind: 'write', address, method: action.method, args: [config.facility, config.incident, BigInt(live.generation), action.id, RECIPIENT, action.amount] };
  }
  return { kind: 'write', address, method: action.method, args: 'key' in action ? [action.key] : [] };
}

async function verifyStep(entry: StepRecord, action: Action) {
  assert(entry.parent, 'Missing parent transaction hash');
  const status = await statusOf(entry.parent);
  entry.status = status.name;
  if (status.name !== 'FINALIZED') {
    assert(!['CANCELED', 'UNDETERMINED', 'LEADER_TIMEOUT', 'VALIDATORS_TIMEOUT'].includes(status.name), `Consensus ended in ${status.name}; pause the run.`);
    return false;
  }
  const expectedFailure = 'reject' in action;
  assert(status.successful !== expectedFailure && status.execution === (expectedFailure ? 'FINISHED_WITH_ERROR' : 'FINISHED_WITH_RETURN'),
    `Unexpected finalized execution · ${status.execution || 'unknown'}`);
  const { receipt, evmReceipt } = await finalizedReceipt(entry.parent);
  assert(sameAddress(receipt.sender, SIGNER) && receipt.fees && entry.quote
    && BigInt(receipt.fees.userValue) === BigInt(entry.quote.userWei)
    && BigInt(receipt.fees.deposit) === BigInt(entry.quote.feeWei) && BigInt(receipt.fees.deposit) <= MAX_FEE,
    'Observed signer, principal, or fee differs from the quote');
  const contract = action.method === 'deploy' ? status.contract ?? receipt.recipient : state.contract;
  assert(isAddress(contract) && sameAddress(receipt.recipient, contract), 'Unrecognized deployed address or target');
  const { config, state: live } = await currentFacility(contract);
  assert(config.revision === OPERATOR_REVISION && config.incident === catalog.incident && config.scope === catalog.scope
    && sameAddress(config.allocator, SIGNER) && sameAddress(config.guardian, SIGNER)
    && config.recipients.length === 1 && sameAddress(config.recipients[0], RECIPIENT)
    && BigInt(config.principal) === PRINCIPAL, 'Finalized configuration differs from approved inputs');
  if (action.method !== 'deploy') {
    const call = callFrom(receipt);
    assert(call.method === action.method, 'Receipt calldata method mismatch');
    if ('key' in action) assert(Array.isArray(call.args) && call.args[0] === action.key, 'Receipt calldata differs from approved evidence or restriction');
  }
  entry.receipt = receipt;
  entry.evmReceipt = evmReceipt;
  entry.config = config;
  entry.state = live;
  entry.successful = status.successful;
  if (action.method === 'deploy') {
    assert(await sha256(await client.getContractCode(contract)) === OPERATOR_SOURCE_HASH, 'Deployed source integrity check failed');
    const gate = await readFinal<{ generation: number; funded: boolean }>(contract, 'finalized_policy_checkpoint');
    assert(BigInt(gate.generation) === 0n && gate.funded === false, 'The on-chain finalized storage guard did not answer correctly');
    assert(live.stage === 'LOCKED' && BigInt(live.available) === 0n && !live.funded, 'Initial facility is not locked');
  }
  if (action.method === 'fund') {
    assert(live.funded && BigInt(live.native_balance) === PRINCIPAL && entry.before, 'Funding principal did not reach the facility');
    entry.after = await snapshot(contract, RECIPIENT);
    assert(BigInt(entry.after.contractWei) - BigInt(entry.before.contractWei) === PRINCIPAL
      && entry.after.recipientWei === entry.before.recipientWei, 'Funding balance observation does not reconcile');
  }
  if (action.method === 'review') {
    const decision = await readFinal<Decision>(contract, 'get_decision', [action.key]);
    const packet = catalog.packets.find(item => item.id === action.key);
    assert(decision.outcome === action.expected && decision.digest === packet?.sha256 && decision.scope === catalog.scope,
      `Finalized evidence outcome was ${decision.outcome || 'missing'}; expected ${action.expected}. Pause before releasing funds.`);
    if (action.expected === 'REVIEW') assert(live.review_required && BigInt(live.available) === 0n, 'Review outcome granted unsupported spending');
    else assert(live.stage === action.expected, 'Finalized facility did not adopt the reviewed stage');
    entry.decision = decision;
  }
  if (action.method === 'allocate') {
    assert(entry.before, 'Missing pre-allocation observation');
    const { args } = callFrom(receipt);
    assert(Array.isArray(args) && args.length === 6 && args[0] === config.facility && args[1] === config.incident
      && args[3] === action.id && sameAddress(args[4], RECIPIENT) && BigInt(args[5]) === action.amount,
    'Finalized allocation calldata differs from the approved request');
    const after = await snapshot(contract, RECIPIENT);
    entry.after = after;
    if (expectedFailure) {
      const additions = newHistory(entry.before.contractHistory, after.contractHistory);
      assert(stringify(receipt).includes('OUTSIDE_CAPACITY')
        && additions.length === 1 && additions[0].hash === entry.parent
        && newHistory(entry.before.recipientHistory, after.recipientHistory).length === 0
        && entry.before.contractWei === after.contractWei && entry.before.recipientWei === after.recipientWei
        && BigInt(live.committed) === 10n * UNIT, 'Over-cap rejection did not reconcile');
    } else {
      const proof = await deliveryProof(entry.before, entry.parent, action.amount, after);
      if (!proof) { entry.status = 'Parent finalized · awaiting separate SEND'; return false; }
      const entries = await readFinal<FacilityEvent[]>(contract, 'list_events', [0, 20]);
      const allocation = entries.find((event): event is Allocation => event.kind === 'allocation' && event.request === action.id);
      assert(allocation && BigInt(allocation.amount) === action.amount && sameAddress(allocation.recipient, RECIPIENT),
        'Finalized allocation ID did not reconcile');
      entry.delivery = proof;
      entry.record = allocation;
    }
  }
  if (action.method === 'restrict') {
    assert(live.restriction === 'LIMITED' && BigInt(live.ceiling) === 25n * UNIT && BigInt(live.committed) === 30n * UNIT
      && BigInt(live.excess) === 5n * UNIT && BigInt(live.available) === 0n, 'Downgrade accounting mismatch');
  }
  state.contract = contract;
  state.config = config;
  state.state = live;
  state.capturedAt = new Date().toISOString();
  entry.status = expectedFailure ? 'Finalized rejection · no transfer' : 'Finalized';
  entry.final = true;
  await persist();
  return true;
}

async function track() {
  if (busy) return;
  const entry = state.steps[index()];
  const action = next();
  if (!entry?.parent || !action) return;
  await lock(async () => {
    try {
      const final = await verifyStep(entry, action);
      retries = 0;
      message = final ? (next() ? 'Verified. Review the next fee.' : 'Ten approved operations verified. Tell Codex the wallet run is complete.')
        : entry.status || 'Tracking consensus';
      if (!final) setTimeout(() => void track(), 5_000);
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      if (/not found|temporary|fetch|network|timeout|rate limit/i.test(text) && retries++ < 6) {
        message = 'Studionet is still indexing this transaction. Checking the existing hash.';
        setTimeout(() => void track(), 6_000);
        return;
      }
      entry.issue = text;
      await persist();
      throw error;
    }
  });
}

observeWallets(window, (options) => {
  const old = providerInput.value;
  wallets = options;
  providerInput.replaceChildren(new Option('Choose a provider', ''), ...wallets.map(option => new Option(option.name, option.id)));
  providerInput.value = old;
  render();
});
providerInput.onchange = () => { wallet = null; prepared = null; quoteBox.textContent = ''; render(); };
connect.onclick = () => void lock(async () => {
  const provider = selected()?.provider;
  assert(provider, 'Choose MetaMask first');
  const context = await requestWalletAccess(provider, true);
  assert(context.chain === CHAIN_ID && sameAddress(context.account, SIGNER), 'Select the approved wallet and Hosted Studionet 61999 in MetaMask');
  wallet = context;
  message = `Authorized · ${context.account}`;
});
prepare.onclick = () => void lock(async () => {
  const action = next(), provider = selected()?.provider;
  assert(action && provider && wallet && sameWallet(await walletContext(provider), wallet), 'Wallet context changed. Reconnect.');
  assert(Number(await rpc<Hex>('eth_chainId')) === CHAIN_ID && await rpc<Hex>('eth_getCode', [RECIPIENT, 'latest']) === '0x',
    'Unexpected network or recipient code');
  const tx = await buildTx(action);
  const userValue = action.method === 'fund' ? PRINCIPAL : 0n;
  const kit = createTransactionKit({ chain: studionet, account: wallet.account, provider });
  const quote = await kit.estimate(feeInput(action, userValue), tx);
  assert(verifyQuote(quote, userValue), 'Live fee quote failed validation or exceeded 0.12 GEN');
  const prior = state.steps.reduce((sum, entry) => sum + BigInt(entry.quote?.feeWei || 0), BigInt(OPERATOR_PRIOR_DEPOSIT));
  assert(prior + quote.feeValue <= 10n * MAX_FEE, 'Approved aggregate fee cap exceeded');
  prepared = { action, tx, quote, issued: Date.now(), wallet };
  quoteBox.textContent = [action.title, `Signer ${wallet.account} · chain ${wallet.chain}`,
    `Principal ${gen(quote.userValue)} simulated GEN`, `Protocol fee deposit ${gen(quote.feeValue)} simulated GEN`,
    `Execution budget ${gen(quote.breakdown.executionBudget)} GEN · message budget ${gen(quote.breakdown.messageFees)} GEN`,
    'amount' in action ? `Recipient ${RECIPIENT} · ${gen(action.amount)} GEN requested` : '',
  ].filter(Boolean).join('\n');
  message = 'Fee verified. Open MetaMask to sign after reviewing the exact action.';
});
sign.onclick = () => void lock(async () => {
  const selection = prepared, provider = selected()?.provider;
  prepared = null;
  assert(selection && provider && !state.steps[index()] && quoteCurrent(selection.issued), 'Request a fresh review before signing');
  assert(sameWallet(await walletContext(provider), selection.wallet), 'Wallet context changed. Reconnect.');
  await requireWalletPermission(provider);
  const freshTx = await buildTx(selection.action);
  assert(stringify(freshTx) === stringify(selection.tx), 'Action parameters changed. Review the new fee.');
  const destination = studionet.consensusMainContract?.address;
  assert(isAddress(destination), 'Unknown Studio consensus entry point');
  const entry: StepRecord = { id: selection.action.id, title: selection.action.title, status: 'Awaiting MetaMask' };
  if (selection.action.method === 'allocate' || selection.action.method === 'fund') {
    assert(state.contract, 'Facility not available');
    entry.before = await snapshot(state.contract, RECIPIENT);
  }
  const guarded = guardWalletSend({
    provider, wallet: selection.wallet, destination, expectedValue: selection.quote.total,
    permitted: () => quoteCurrent(selection.issued) && selected()?.provider === provider,
    beforeForward: async () => { state.steps.push(entry); await persist(); },
    broadcast: hash => { entry.walletHash = hash; entry.parent = hash; localStorage.setItem(storageKey, stringify(state)); },
  });
  const kit = createTransactionKit({ chain: studionet, provider: guarded, account: selection.wallet.account });
  const freshQuote = await kit.estimate(feeInput(selection.action, selection.quote.userValue), freshTx);
  assert(verifyQuote(freshQuote, selection.quote.userValue) && stringify(freshQuote.distribution) === stringify(selection.quote.distribution)
    && freshQuote.feeValue === selection.quote.feeValue, 'The live fee changed. Review again.');
  entry.quote = { feeWei: freshQuote.feeValue.toString(), userWei: freshQuote.userValue.toString(),
    executionWei: freshQuote.breakdown.executionBudget.toString(), messageWei: freshQuote.breakdown.messageFees.toString() };
  message = 'Confirm in MetaMask. The next operation stays unavailable until this one verifies.';
  render();
  try {
    const submitted = await kit.submit(freshQuote, freshTx);
    assert(isTx(submitted.genlayerTxId), 'Missing GenLayer transaction ID');
    entry.parent = submitted.genlayerTxId;
    entry.status = 'SUBMITTED';
    await persist();
    setTimeout(() => void track(), 2_000);
  } catch (error) {
    if (walletErrorCode(error) === 4001 && state.steps.at(-1) === entry && !entry.parent) state.steps.pop();
    await persist();
    throw error;
  }
});
resume.onclick = () => { retries = 0; void track(); };
render();
if (state.steps[index()]?.parent) setTimeout(() => void track(), 1_000);
