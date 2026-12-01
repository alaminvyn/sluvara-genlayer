import { createTransactionKit, type PolicyQuote, type SubmitInput } from '@genlayer/transaction-kit';
import source from '../contracts/sluvara.py';
import catalog from '../public/historical/index.json';
import { assert, callFrom, client, currentFacility, finalizedReceipt, readFinal, rpc, statusOf, studionet,
  type Decision, type StepRecord, type Verification } from '../src/chain.ts';
import { CHAIN_ID, EXPLORER, gen, isAddress, isTx, MAX_FEE, PRINCIPAL, RECIPIENT, REPOSITORY,
  sameAddress, sameWallet, sha256, SIGNER, stringify, UNIT, verifyQuote, quoteCurrent, walletContext,
  type Hex, type WalletContext } from '../src/domain.ts';
import { guardWalletSend, observeWallets, requestWalletAccess, requireWalletPermission, type WalletOption } from '../src/wallet.ts';

const SOURCE = 'db7590ba70c67650265bab59b29e342838fe65e1d8ed49236c2b96b07c468de4';
const HISTORY = 'e6849a78530eee9c7056812c4ccdc7b2a58e468c';
const BUDGET = 275000000000060463n;
const plan = [
  { id: 'deploy', title: 'Deploy the unfunded facility', fee: 75000000000018429n, generation: 0n, outcome: 'LOCKED' },
  { id: 'locked', title: 'Review April 20 for LOCKED', fee: 100000000000021017n, generation: 1n, outcome: 'LOCKED', key: 'apr20' },
  { id: 'limited', title: 'Review May 14 for LIMITED', fee: 100000000000021017n, generation: 2n, outcome: 'LIMITED', key: 'may14' },
] as const;
type Action = typeof plan[number];
type Session = Verification & { phase: 'v3-stage1'; halted?: string };
const storageKey = 'sluvara-v3-stage1:' + SOURCE;
let state: Session = { schema: 1, phase: 'v3-stage1', chainId: CHAIN_ID, contract: null,
  historicalRevision: HISTORY, sourceSha256: SOURCE, steps: [] };
const control = (id: string) => document.querySelector<HTMLButtonElement>('#' + id)!;
const select = document.querySelector<HTMLSelectElement>('#wallet')!;
const quoteBox = document.querySelector<HTMLElement>('#quote')!;
const signal = document.querySelector<HTMLElement>('#status')!;
const timeline = document.querySelector<HTMLElement>('#steps')!;
let wallets: WalletOption[] = [];
let wallet: WalletContext | null = null;
let busy = false;
let ready = false;
let prepared: { action: Action; tx: SubmitInput; quote: PolicyQuote; wallet: WalletContext; issued: number } | null = null;
let message = 'Checking the signing record.';
const position = () => state.steps.findIndex(step => !step.final) < 0 ? state.steps.length : state.steps.findIndex(step => !step.final);
const next = () => plan[position()];
const provider = () => wallets.find(item => item.id === select.value)?.provider;
const feeInput = (action: Action) => ({ preset: 'low' as const, userValue: 0n,
  ...('key' in action ? { overrides: { rotations: [1n, 0n] } } : {}) });

function render() {
  const action = next(), waiting = state.steps[position()];
  signal.textContent = message;
  control('connect').disabled = !ready || busy || Boolean(state.halted) || !provider() || !action;
  control('prepare').disabled = !ready || busy || Boolean(state.halted) || !wallet || !action || Boolean(waiting);
  control('prepare').textContent = action ? 'Review fee · ' + action.title : 'Stage 1 complete';
  control('sign').disabled = !ready || busy || Boolean(state.halted) || !prepared || Boolean(waiting);
  control('resume').disabled = !ready || busy || Boolean(state.halted) || !waiting?.parent;
  select.disabled = busy || Boolean(state.halted);
  timeline.replaceChildren(...plan.map((item, index) => {
    const li = document.createElement('li');
    const entry = state.steps[index];
    li.textContent = item.title + ' · ' + (entry?.status || 'awaiting action');
    if (entry?.parent) {
      const link = document.createElement('a');
      link.href = EXPLORER + '/tx/' + entry.parent;
      link.textContent = ' Parent receipt';
      li.append(link);
    }
    return li;
  }));
}

async function persist(reserve = false) {
  const body = stringify(state);
  localStorage.setItem(storageKey, body);
  const response = await fetch('/record', { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Sluvara-Reserve': reserve ? '1' : '0' }, body });
  assert(response.ok, 'Signing record could not be saved. Stop here.');
}

async function run(action: () => Promise<void>) {
  if (busy || state.halted) return;
  busy = true;
  render();
  try { await action(); }
  catch (error) {
    prepared = null;
    state.halted = error instanceof Error ? error.message : String(error);
    const entry = state.steps[position()];
    if (entry) entry.issue = state.halted;
    message = 'Stopped. ' + state.halted;
    if (ready) await persist().catch(() => {});
  }
  finally { busy = false; render(); }
}

async function verifyStorage(action: Action, address: Hex) {
  const { config, state: live } = await currentFacility(address);
  assert(config.revision === HISTORY && config.policy_version === 'sluvara/recovery/3'
    && config.incident === catalog.incident && config.scope === catalog.scope && BigInt(config.principal) === PRINCIPAL
    && sameAddress(config.allocator, SIGNER) && sameAddress(config.guardian, SIGNER)
    && config.recipients.length === 1 && sameAddress(config.recipients[0], RECIPIENT), 'Unexpected facility configuration.');
  const gate = await readFinal<{ generation: number; funded: boolean }>(address, 'finalized_policy_checkpoint');
  assert(gate.funded === false && live.funded === false && BigInt(gate.generation) === action.generation
    && BigInt(live.generation) === action.generation && BigInt(live.available) === 0n && BigInt(live.committed) === 0n
    && BigInt(live.native_balance) === 0n && BigInt(live.ceiling) === (action.outcome === 'LIMITED' ? 25n * UNIT : 0n)
    && live.stage === action.outcome && live.evidence_stage === action.outcome && !live.restriction && !live.review_required,
    'Finalized storage did not reach the expected unfunded checkpoint.');
  return { config, live };
}

async function build(action: Action): Promise<SubmitInput> {
  if (!('key' in action)) {
    assert(await sha256(source) === SOURCE, 'Local source differs from the rehearsed bytes.');
    return { kind: 'deploy', code: source, leaderOnly: false, args: [catalog.incident, catalog.scope,
      REPOSITORY, HISTORY, catalog.packets.map(packet => packet.id + '=' + packet.sha256), PRINCIPAL, SIGNER, [RECIPIENT]] };
  }
  assert(isAddress(state.contract) && position() > 0, 'Verify deployment before review.');
  await verifyStorage(plan[position() - 1], state.contract);
  return { kind: 'write', address: state.contract, method: 'review', args: [action.key] };
}

function checkQuote(action: Action, quote: PolicyQuote) {
  const deposited = state.steps.reduce((sum, step) => sum + BigInt(step.quote?.feeWei || 0), 0n);
  assert(verifyQuote(quote, 0n) && quote.feeValue === action.fee && deposited + quote.feeValue <= BUDGET,
    'The live fee or principal differs from the Stage 1 approval.');
}

function track() {
  void run(async () => {
    const action = next(), entry = state.steps[position()];
    if (!action || !entry?.parent) return;
    const result = await statusOf(entry.parent);
    if (['UNDETERMINED', 'CANCELED', 'LEADER_TIMEOUT', 'VALIDATORS_TIMEOUT'].includes(result.name)) {
      entry.status = result.name;
      throw new Error('Unexpected consensus status ' + result.name + '.');
    }
    if (result.name !== 'FINALIZED') {
      entry.status = result.name;
      message = 'Tracking the existing transaction · ' + result.name;
      setTimeout(track, 5000);
      return;
    }
    const { receipt, evmReceipt } = await finalizedReceipt(entry.parent);
    entry.receipt = receipt;
    entry.evmReceipt = evmReceipt;
    const decisionStatus = (receipt as { consensus_history?: { latestDecision?: { status?: string } } }).consensus_history?.latestDecision?.status;
    assert(decisionStatus === 'ACCEPTED' && result.successful && result.execution === 'FINISHED_WITH_RETURN',
      'Unexpected final consensus or execution · ' + (decisionStatus || result.execution));
    assert(entry.quote && receipt.fees && sameAddress(receipt.sender, SIGNER) && BigInt(receipt.value) === 0n
      && BigInt(receipt.fees.userValue) === 0n && BigInt(receipt.fees.deposit) === action.fee
      && BigInt(receipt.fees.deposit) <= MAX_FEE, 'The finalized receipt differs from the approved quote.');
    const address = 'key' in action ? state.contract : result.contract ?? receipt.recipient;
    assert(isAddress(address) && sameAddress(receipt.recipient, address), 'Unexpected contract address.');
    const { config, live } = await verifyStorage(action, address);
    if ('key' in action) {
      const call = callFrom(receipt);
      const decision = await readFinal<Decision>(address, 'get_decision', [action.key]);
      assert(call.method === 'review' && Array.isArray(call.args) && call.args.length === 1 && call.args[0] === action.key
        && decision.key === action.key && decision.outcome === action.outcome && BigInt(decision.generation) === action.generation
        && decision.digest === catalog.packets.find(packet => packet.id === action.key)?.sha256 && decision.scope === catalog.scope,
        'The signed evidence or finalized decision differs from the requested checkpoint.');
      entry.decision = decision;
    } else {
      assert(await sha256(await client.getContractCode(address)) === SOURCE, 'Deployed source differs from the rehearsed bytes.');
    }
    state.contract = address;
    state.config = entry.config = config;
    state.state = entry.state = live;
    state.capturedAt = new Date().toISOString();
    entry.status = 'Finalized and verified';
    entry.successful = entry.final = true;
    await persist();
    message = next() ? 'Verified. Review the next fee.' : 'Stage 1 verified. This console has no funding action.';
  });
}

observeWallets(window, options => {
  const selected = select.value;
  wallets = options;
  select.replaceChildren(new Option('Choose a provider', ''), ...options.map(opt => new Option(opt.name, opt.id)));
  select.value = selected;
  render();
});
select.onchange = () => { wallet = prepared = null; quoteBox.textContent = ''; render(); };
control('connect').onclick = () => void run(async () => {
  const selected = provider();
  assert(selected, 'Select MetaMask.');
  const context = await requestWalletAccess(selected, true);
  assert(context.chain === CHAIN_ID && sameAddress(context.account, SIGNER), 'Select the approved account on Hosted Studionet 61999.');
  wallet = context;
  message = 'Authorized wallet · ' + context.account;
});
control('prepare').onclick = () => void run(async () => {
  const action = next(), selected = provider();
  assert(action && selected && wallet && !state.steps[position()] && sameWallet(await walletContext(selected), wallet),
    'The wallet or signing record changed.');
  assert(Number(await rpc<Hex>('eth_chainId')) === CHAIN_ID, 'Unexpected chain.');
  const tx = await build(action);
  const kit = createTransactionKit({ chain: studionet, account: wallet.account, provider: selected });
  const quote = await kit.estimate(feeInput(action), tx);
  checkQuote(action, quote);
  prepared = { action, tx, quote, issued: Date.now(), wallet };
  quoteBox.textContent = [action.title, 'Hosted Studionet 61999 · ' + wallet.account, 'Principal: 0 simulated GEN',
    'Protocol fee deposit: ' + gen(quote.feeValue) + ' simulated GEN',
    'Execution budget: ' + gen(quote.breakdown.executionBudget) + ' GEN · Message budget: ' + gen(quote.breakdown.messageFees) + ' GEN'].join('\n');
  message = 'Quote verified. Review the exact action, then open MetaMask.';
});
control('sign').onclick = () => void run(async () => {
  const review = prepared, selected = provider();
  prepared = null;
  assert(review && selected && review.action === next() && !state.steps[position()] && quoteCurrent(review.issued)
    && sameWallet(await walletContext(selected), review.wallet), 'The quote or wallet changed. Stop here.');
  await requireWalletPermission(selected);
  const tx = await build(review.action);
  assert(stringify(tx) === stringify(review.tx), 'The approved transaction parameters changed.');
  const destination = studionet.consensusMainContract?.address;
  assert(isAddress(destination), 'Missing Hosted Studionet consensus destination.');
  const entry: StepRecord = { id: review.action.id, title: review.action.title, status: 'Awaiting MetaMask' };
  const guarded = guardWalletSend({ provider: selected, wallet: review.wallet, destination, expectedValue: review.quote.total,
    permitted: () => !state.halted && quoteCurrent(review.issued) && selected === provider(),
    beforeForward: async () => { state.steps.push(entry); await persist(true); },
    broadcast: hash => { entry.walletHash = entry.parent = hash; localStorage.setItem(storageKey, stringify(state)); } });
  const kit = createTransactionKit({ chain: studionet, account: review.wallet.account, provider: guarded });
  const quote = await kit.estimate(feeInput(review.action), tx);
  checkQuote(review.action, quote);
  assert(stringify(quote.distribution) === stringify(review.quote.distribution), 'The live quote changed.');
  entry.quote = { feeWei: String(quote.feeValue), userWei: '0',
    executionWei: String(quote.breakdown.executionBudget), messageWei: String(quote.breakdown.messageFees) };
  message = 'Confirm this individual transaction in MetaMask.';
  render();
  const submitted = await kit.submit(quote, tx);
  assert(isTx(submitted.genlayerTxId), 'The wallet did not return a transaction hash. Stop and inspect the wallet activity.');
  entry.parent = submitted.genlayerTxId;
  entry.status = 'SUBMITTED';
  await persist();
  setTimeout(track, 5000);
});
control('resume').onclick = track;
render();
void run(async () => {
  const response = await fetch('/session');
  assert(response.ok, 'The signed session could not be read.');
  const saved: Session | null = await response.json();
  assert(!saved || (saved.phase === 'v3-stage1' && saved.sourceSha256 === SOURCE), 'The saved session targets another deployment.');
  const browser: Session | null = JSON.parse(localStorage.getItem(storageKey) || 'null');
  if (browser && stringify(browser) !== stringify(saved)) throw new Error('Browser and signing records differ. Inspect the existing wallet activity.');
  if (saved) state = saved;
  ready = true;
  message = state.halted ? 'Stopped. ' + state.halted : next() ? 'Choose MetaMask and connect.' : 'Stage 1 complete.';
  if (!state.halted && state.steps[position()]?.parent) setTimeout(track, 1000);
});
