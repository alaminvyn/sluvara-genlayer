import { createTransactionKit, type PolicyQuote, type SubmitInput } from '@genlayer/transaction-kit';
import catalog from '../public/historical/index.json';
import { assert, callFrom, currentFacility, deliveryProof, finalizedReceipt, hasUserError, newHistory, readFinal, rpc,
  snapshot, statusOf, studionet, client, type Allocation, type Decision, type FacilityEvent, type FacilityState,
  type StepRecord, type Verification } from '../src/chain.ts';
import { CHAIN_ID, EXPLORER, gen, isAddress, isTx, MAX_FEE, PRINCIPAL, RECIPIENT, REPOSITORY, sameAddress,
  sameWallet, sha256, SIGNER, stringify, UNIT, verifyQuote, quoteCurrent, walletContext, type Hex, type WalletContext } from '../src/domain.ts';
import { guardWalletSend, observeWallets, requestWalletAccess, requireWalletPermission, type WalletOption } from '../src/wallet.ts';

const FACILITY = '0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68';
const HISTORY = 'e6849a78530eee9c7056812c4ccdc7b2a58e468c';
const SOURCE_HASH = 'db7590ba70c67650265bab59b29e342838fe65e1d8ed49236c2b96b07c468de4';
const PRIOR_DEPOSIT = 950000000000215659n;
const AGGREGATE_CAP = 1530000000000000000n;
const APPROVED_STANDARD = 75000000000018429n;
const APPROVED_REVIEW = 100000000000021017n;
const plan = [
  { id: 'fund', title: 'Fund 100 units · 0.00001 GEN', method: 'fund' },
  { id: 'limited-delivery', title: 'Allocate 10 units · 0.000001 GEN', method: 'allocate', amount: 10n * UNIT },
  { id: 'over-cap', title: 'Test rejection of a 16-unit request', method: 'allocate', amount: 16n * UNIT, reject: true },
  { id: 'restored', title: 'Review May 27 · RESTORED', method: 'review', key: 'may27', expected: 'RESTORED' },
  { id: 'restored-delivery', title: 'Allocate 20 units · 0.000002 GEN', method: 'allocate', amount: 20n * UNIT },
  { id: 'downgrade', title: 'Restrict ceiling to LIMITED', method: 'restrict', key: 'LIMITED' },
  { id: 'ambiguous', title: 'Review conflicting recovery evidence', method: 'review', key: 'may27-review', expected: 'REVIEW' },
] as const;
type Action = typeof plan[number];
type Stage2Session = Verification & { phase: 'v3-stage2'; halted?: string };
const storageKey = 'sluvara-v3-stage2:' + FACILITY;
let state: Stage2Session = {
  schema: 1, phase: 'v3-stage2', chainId: CHAIN_ID, contract: FACILITY,
  historicalRevision: HISTORY, sourceSha256: SOURCE_HASH, steps: [],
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
let ready = false;
let prepared: { action: Action; tx: SubmitInput; quote: PolicyQuote; issued: number; wallet: WalletContext } | null = null;
let message = 'Checking the Stage 2 signing record.';

function selected() { return wallets.find(item => item.id === providerInput.value); }
function index() { return state.steps.findIndex(step => !step.final) >= 0
  ? state.steps.findIndex(step => !step.final) : state.steps.length; }
function next() { return plan[index()]; }

function feeInput(action: Action, userValue: bigint) {
  return { preset: 'low' as const, userValue,
    ...(action.method === 'review' ? { overrides: { rotations: [1n, 0n] } } : {}) };
}

async function persist(reserve = false) {
  const body = stringify(state);
  localStorage.setItem(storageKey, body);
  const response = await fetch('/record', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Sluvara-Reserve': reserve ? '1' : '0' }, body });
  assert(response.ok, 'Local raw evidence capture failed');
}

function render() {
  const step = next();
  signal.textContent = message;
  prepare.textContent = step ? `Review fee · ${step.title}` : 'Run complete';
  const disabled = !ready || busy || Boolean(state.halted);
  prepare.disabled = disabled || !wallet || !step || Boolean(state.steps[index()]);
  connect.disabled = disabled || !selected() || !step;
  providerInput.disabled = disabled;
  sign.disabled = disabled || !prepared || Boolean(state.steps[index()]);
  resume.disabled = disabled || !state.steps[index()]?.parent;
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
  if (busy || state.halted) return;
  busy = true;
  render();
  try { await action(); } catch (error) {
    prepared = null;
    state.halted = error instanceof Error ? error.message : String(error);
    const entry = state.steps[index()];
    if (entry) entry.issue = state.halted;
    message = 'Stopped. ' + state.halted;
    if (ready) await persist().catch(() => {});
  }
  finally { busy = false; render(); }
}

async function facility() {
  const result = await currentFacility(FACILITY);
  const { config } = result;
  assert(config.revision === HISTORY && config.repository === REPOSITORY && config.policy_version === 'sluvara/recovery/3'
    && config.incident === catalog.incident && config.scope === catalog.scope && BigInt(config.principal) === PRINCIPAL
    && sameAddress(config.allocator, SIGNER) && sameAddress(config.guardian, SIGNER)
    && config.recipients.length === 1 && sameAddress(config.recipients[0], RECIPIENT), 'Finalized facility configuration changed.');
  return result;
}

function confirmCheckpoint(live: FacilityState, stage: 'LIMITED' | 'RESTORED', generation: bigint,
  committedUnits: bigint, availableUnits: bigint, funded: boolean, restricted = false, reviewRequired = false) {
  assert(live.stage === stage && BigInt(live.generation) === generation && live.funded === funded
    && BigInt(live.committed) === committedUnits * UNIT && BigInt(live.available) === availableUnits * UNIT
    && live.restriction === (restricted ? 'LIMITED' : '') && live.review_required === reviewRequired
    && BigInt(live.native_balance) === (funded ? (100n - committedUnits) * UNIT : 0n),
  'Finalized facility state changed from the approved checkpoint.');
}

async function buildTx(action: Action): Promise<SubmitInput> {
  const { state: live, config } = await facility();
  const checkpoints = [
    ['LIMITED', 2n, 0n, 0n, false], ['LIMITED', 2n, 0n, 25n, true],
    ['LIMITED', 2n, 10n, 15n, true], ['LIMITED', 2n, 10n, 15n, true],
    ['RESTORED', 3n, 10n, 90n, true], ['RESTORED', 3n, 30n, 70n, true],
    ['LIMITED', 4n, 30n, 0n, true, true],
  ] as const;
  const [stage, generation, committed, available, funded, restricted] = checkpoints[index()];
  confirmCheckpoint(live, stage, generation, committed, available, funded, restricted);
  assert(BigInt(live.expires_at) > BigInt(Math.floor(Date.now() / 1000)), 'The current policy decision expired.');
  if (action.method === 'fund') {
    assert(await sha256(await client.getContractCode(FACILITY)) === SOURCE_HASH, 'Deployed source differs from the verified Stage 1 candidate.');
    const decision = await readFinal<Decision>(FACILITY, 'get_decision', ['may14']);
    assert(decision.outcome === 'LIMITED' && BigInt(decision.generation) === 2n
      && decision.scope === catalog.scope && decision.digest === catalog.packets.find(item => item.id === 'may14')?.sha256,
    'The finalized May LIMITED decision could not be verified.');
  }
  if (action.method === 'allocate') {
    return { kind: 'write', address: FACILITY, method: action.method,
      args: [config.facility, config.incident, BigInt(live.generation), action.id, RECIPIENT, action.amount] };
  }
  return { kind: 'write', address: FACILITY, method: action.method, args: 'key' in action ? [action.key] : [] };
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
  entry.receipt = receipt;
  entry.evmReceipt = evmReceipt;
  assert(receipt.consensus_history?.latestDecision?.status === 'ACCEPTED', 'The finalized consensus did not accept execution.');
  assert(sameAddress(receipt.sender, SIGNER) && receipt.fees && entry.quote
    && BigInt(receipt.fees.userValue) === BigInt(entry.quote.userWei)
    && BigInt(receipt.value) === BigInt(entry.quote.userWei)
    && BigInt(receipt.fees.deposit) === BigInt(entry.quote.feeWei) && BigInt(receipt.fees.deposit) <= MAX_FEE,
    'Observed signer, principal, or fee differs from the quote');
  assert(sameAddress(receipt.recipient, FACILITY), 'Unexpected facility target');
  const contract = FACILITY;
  const { config, state: initial } = await facility();
  let live = initial;
  const call = callFrom(receipt);
  assert(call.method === action.method, 'Receipt calldata method mismatch');
  if ('key' in action) assert(Array.isArray(call.args) && call.args.length === 1 && call.args[0] === action.key, 'Receipt calldata differs from approved evidence or restriction');
  entry.config = config;
  entry.successful = status.successful;
  if (action.method === 'fund') {
    confirmCheckpoint(live, 'LIMITED', 2n, 0n, 25n, true);
    assert(entry.before, 'Missing pre-funding balance read.');
    entry.after = await snapshot(contract, RECIPIENT);
    const additions = newHistory(entry.before.contractHistory, entry.after.contractHistory);
    assert(BigInt(entry.before.contractWei) === 0n && BigInt(entry.after.contractWei) === PRINCIPAL
      && entry.after.recipientWei === entry.before.recipientWei && additions.length === 1 && additions[0].hash === entry.parent
      && newHistory(entry.before.recipientHistory, entry.after.recipientHistory).length === 0, 'Funding balance observation does not reconcile');
  }
  if (action.method === 'review') {
    const decision = await readFinal<Decision>(contract, 'get_decision', [action.key]);
    const packet = catalog.packets.find(item => item.id === action.key);
    assert(decision.key === action.key && decision.outcome === action.expected && decision.digest === packet?.sha256 && decision.scope === catalog.scope,
      `Finalized evidence outcome was ${decision.outcome || 'missing'}; expected ${action.expected}. Pause before releasing funds.`);
    if (action.expected === 'REVIEW') {
      assert(live.review_required && BigInt(live.generation) === 5n && BigInt(decision.generation) === 5n,
        'The conflicting evidence did not record a new REVIEW decision.');
      confirmCheckpoint(live, 'LIMITED', 5n, 30n, 0n, true, true, true);
    } else {
      assert(BigInt(decision.generation) === 3n, 'RESTORED was recorded at an unexpected generation.');
      confirmCheckpoint(live, 'RESTORED', 3n, 10n, 90n, true);
    }
    entry.decision = decision;
  }
  if (action.method === 'allocate') {
    assert(entry.before, 'Missing pre-allocation observation');
    const { args } = callFrom(receipt);
    assert(Array.isArray(args) && args.length === 6 && args[0] === config.facility && args[1] === config.incident
      && BigInt(args[2]) === (action.id === 'restored-delivery' ? 3n : 2n)
      && args[3] === action.id && sameAddress(args[4], RECIPIENT) && BigInt(args[5]) === action.amount,
    'Finalized allocation calldata differs from the approved request');
    const after = await snapshot(contract, RECIPIENT);
    entry.after = after;
    if (expectedFailure) {
      const additions = newHistory(entry.before.contractHistory, after.contractHistory);
      assert(hasUserError(receipt, 'OUTSIDE_CAPACITY')
        && additions.length === 1 && additions[0].hash === entry.parent
        && newHistory(entry.before.recipientHistory, after.recipientHistory).length === 0
        && entry.before.contractWei === after.contractWei && entry.before.recipientWei === after.recipientWei
        && BigInt(live.committed) === 10n * UNIT, 'Over-cap rejection did not reconcile');
      confirmCheckpoint(live, 'LIMITED', 2n, 10n, 15n, true);
    } else {
      const proof = await deliveryProof(entry.before, entry.parent, action.amount, after);
      if (!proof) { entry.status = 'Parent finalized · awaiting separate SEND'; return false; }
      live = await readFinal<FacilityState>(contract, 'get_state');
      if (action.id === 'limited-delivery') confirmCheckpoint(live, 'LIMITED', 2n, 10n, 15n, true);
      else confirmCheckpoint(live, 'RESTORED', 3n, 30n, 70n, true);
      const entries = await readFinal<FacilityEvent[]>(contract, 'list_events', [0, 20]);
      const allocation = entries.find((event): event is Allocation => event.kind === 'allocation' && event.request === action.id);
      assert(allocation && BigInt(allocation.amount) === action.amount && sameAddress(allocation.recipient, RECIPIENT),
        'Finalized allocation ID did not reconcile');
      entry.delivery = proof;
      entry.record = allocation;
    }
  }
  if (action.method === 'restrict') {
    confirmCheckpoint(live, 'LIMITED', 4n, 30n, 0n, true, true);
    assert(live.restriction === 'LIMITED' && BigInt(live.ceiling) === 25n * UNIT && BigInt(live.committed) === 30n * UNIT
      && BigInt(live.excess) === 5n * UNIT && BigInt(live.available) === 0n, 'Downgrade accounting mismatch');
  }
  state.contract = contract;
  state.config = config;
  state.state = entry.state = live;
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
    const final = await verifyStep(entry, action);
    message = final ? (next() ? 'Verified. Review the next fee.' : 'Stage 2 verified. All seven approved operations are complete.')
      : entry.status || 'Tracking consensus';
    if (!final) setTimeout(() => void track(), 5_000);
  });
}

function checkQuote(action: Action, quote: PolicyQuote) {
  const principal = action.method === 'fund' ? PRINCIPAL : 0n;
  const deposit = action.method === 'review' ? APPROVED_REVIEW : APPROVED_STANDARD;
  const prior = state.steps.reduce((sum, step) => sum + BigInt(step.quote?.feeWei || 0), PRIOR_DEPOSIT);
  assert(verifyQuote(quote, principal) && quote.feeValue === deposit && prior + quote.feeValue <= AGGREGATE_CAP,
    'The live quote differs from the approved deposit or principal, or exceeds the aggregate cap.');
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
  checkQuote(action, quote);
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
    permitted: () => !state.halted && quoteCurrent(selection.issued) && selected()?.provider === provider,
    beforeForward: async () => { state.steps.push(entry); await persist(true); },
    broadcast: hash => { entry.walletHash = hash; entry.parent = hash; localStorage.setItem(storageKey, stringify(state)); },
  });
  const kit = createTransactionKit({ chain: studionet, provider: guarded, account: selection.wallet.account });
  const freshQuote = await kit.estimate(feeInput(selection.action, selection.quote.userValue), freshTx);
  checkQuote(selection.action, freshQuote);
  assert(stringify(freshQuote.distribution) === stringify(selection.quote.distribution)
    && freshQuote.feeValue === selection.quote.feeValue, 'The live fee changed. Review again.');
  entry.quote = { feeWei: freshQuote.feeValue.toString(), userWei: freshQuote.userValue.toString(),
    executionWei: freshQuote.breakdown.executionBudget.toString(), messageWei: freshQuote.breakdown.messageFees.toString() };
  message = 'Confirm in MetaMask. The next operation stays unavailable until this one verifies.';
  render();
  const submitted = await kit.submit(freshQuote, freshTx);
  assert(isTx(submitted.genlayerTxId), 'Missing GenLayer transaction ID. Inspect the existing wallet activity.');
  entry.parent = submitted.genlayerTxId;
  entry.status = 'SUBMITTED';
  await persist();
  setTimeout(() => void track(), 5_000);
});
resume.onclick = () => void track();
render();
void lock(async () => {
  const response = await fetch('/session');
  assert(response.ok, 'The saved Stage 2 signing record could not be read.');
  const saved: Stage2Session | null = await response.json();
  assert(!saved || (saved.phase === 'v3-stage2' && sameAddress(saved.contract, FACILITY)
    && saved.sourceSha256 === SOURCE_HASH && saved.historicalRevision === HISTORY), 'The saved session targets another facility.');
  const browser: Stage2Session | null = JSON.parse(localStorage.getItem(storageKey) || 'null');
  assert(!browser || stringify(browser) === stringify(saved), 'The browser and saved signing records differ. Inspect existing wallet activity.');
  if (saved) state = saved;
  ready = true;
  message = state.halted ? 'Stopped. ' + state.halted : next() ? 'Choose MetaMask and connect your authorized account.' : 'Stage 2 complete.';
  if (!state.halted && state.steps[index()]?.parent) setTimeout(() => void track(), 1_000);
});
