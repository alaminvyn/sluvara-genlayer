import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import '@fontsource/ibm-plex-mono/400.css';
import './styles.css';
import { CapitalFlow } from './Flow.tsx';
import type { FacilityConfig, FacilityState, StepRecord, Verification } from './chain.ts';
import { confirmedAmount, loadArchive } from './archive.ts';
import { addressLink, gen, REPOSITORY, sha256, short, txLink, UNIT, units } from './domain.ts';

const AllocationDesk = lazy(() => import('./Desk.tsx').then(module => ({ default: module.AllocationDesk })));
const routes = [
  ['/', 'Overview'], ['/recovery', 'Recovery'], ['/facility', 'Facility'], ['/activity', 'Activity'],
] as const;
const casebook = [
  { id: 'apr20', action: 'locked', title: 'Containment', date: '20 Apr 2026', tier: 'Locked', cap: '0%',
    text: 'Emergency restrictions were in effect while the bridge backing deficit remained unresolved.' },
  { id: 'may14', action: 'limited', title: 'First refill', date: '14 May 2026', tier: 'Limited', cap: '25%',
    text: 'A verified first transfer showed material progress. The facility releases only a quarter of its policy principal at this stage.' },
  { id: 'may27', action: 'restored', title: 'Operational recovery', date: '27 May 2026', tier: 'Restored', cap: '100%',
    text: 'Operational closure, the matching refill, and Ethereum Core WETH changes jointly support restoration within this scope.' },
  { id: 'may27-review', action: 'ambiguous', title: 'Conflicting evidence', date: '27 May 2026', tier: 'Review', cap: 'No increase',
    text: 'The executed chain events are the same as in the restored packet. The operator statement describes a different transfer, leaving closure unsupported.' },
] as const;
const scenario = [
  { id: 'limited-delivery', title: 'First release', detail: '10 units out after the first verified refill.' },
  { id: 'over-cap', title: 'Over-cap request', detail: 'A 16-unit request with 15 units of capacity remaining.' },
  { id: 'restored-delivery', title: 'Second release', detail: '20 more units after restoration was established.' },
  { id: 'downgrade', title: 'Guardian downgrade', detail: 'A lower ceiling after funds have already left.' },
] as const;
type Case = typeof casebook[number];
type Item = { id: string; kind: string; title: string; url: string; published: number; revision: string; body: string };
type Packet = { cutoff: number; items: Item[] };
type PacketIndex = { packets: { id: string; path: string; sha256: string; cutoffUtc: string }[] };
const label = (amount: string | number | bigint) => `${units(amount)} u`;
const dateTime = (timestamp: number | string) => new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
}).format(typeof timestamp === 'number' ? timestamp * 1000 : new Date(timestamp)) + ' UTC';

function Brand() {
  return <a href="/" className="brand" aria-label="Sluvara home"><img src="/brand/logo.svg" alt="" width="45" height="36" /><span>sluvara</span></a>;
}

function Header({ path }: { path: string }) {
  return <header className="topbar shell">
    <Brand />
    <nav aria-label="Primary">{routes.map(([href, title]) =>
      <a key={href} href={href} aria-current={href === path ? 'page' : undefined}>{title}</a>)}</nav>
    <div className="environment"><i /> <span>Hosted Studionet</span></div>
  </header>;
}

function Footer({ archive }: { archive?: Verification }) {
  const source = archive?.sourceRevision ? `https://github.com/${REPOSITORY}/blob/${archive.sourceRevision}/contracts/sluvara.py`
    : `https://github.com/${REPOSITORY}`;
  return <footer className="site-footer shell">
    <div><Brand /><p>Capital returns with consensus.</p></div>
    <div className="footer-links"><a href="/verify">How to verify</a><a href={source}>Contract source</a><a href="/historical/index.json">Evidence manifest</a></div>
    <p className="footer-scope">Historical DeFi replay · Simulated GEN · No Aave integration</p>
  </footer>;
}

function EvidencePill({ step, empty = 'Awaiting finalized record' }: { step?: StepRecord; empty?: string }) {
  const label = step?.final ? (step.delivery ? 'Confirmed delivery' : step.successful ? 'Finalized'
    : step.id === 'over-cap' ? 'Rejected · no transfer' : step.status || 'Finalized rejection') : empty;
  return <span className={`evidence-pill ${step?.final && step.successful ? 'ready' : ''}`}>{label}</span>;
}

function PageIntro({ kicker, title, text }: { kicker: string; title: string; text: string }) {
  return <div className="page-intro"><p className="section-label">{kicker}</p><h1>{title}</h1><p className="lede">{text}</p></div>;
}

function Overview({ steps, contract }: { steps: StepRecord[]; contract?: string | null }) {
  return <main id="main" className="shell">
    <section className="hero">
      <div className="hero-copy">
        <p className="section-label"><span className="label-line" /> Evidence-driven capital recovery</p>
        <h1>Capital returns<br />with <em>consensus.</em></h1>
        <p className="lede">Recovery evidence determines how much restricted capital can be released. Sluvara turns that decision into a spending limit anyone can verify.</p>
        <div className="actions"><a className="button primary" href="/facility">Open facility</a><a className="button secondary" href="/recovery">Explore the recovery</a></div>
        <div className="hero-context"><span>Replay scope</span><strong>Kelp rsETH / Aave V3 Ethereum Core WETH</strong></div>
      </div>
      <div className="hero-visual"><CapitalFlow steps={steps} /><p className="figure-note">1 unit = 0.0000001 simulated GEN.{contract ? ' Checkpoints use archived finalized execution.' : ' Verified facility balances appear after execution.'}</p></div>
    </section>
    <section className="stages-band" aria-label="Recovery policy stages">
      {casebook.slice(0, 3).map(item => <a href={`/recovery#${item.id}`} className={`stage-band-item stage-${item.tier.toLowerCase()}`} key={item.id}>
        <div><span>{item.tier}</span><strong>{item.title}</strong></div><span className="stage-percent">{item.cap}</span>
      </a>)}
    </section>
    <section className="home-activity">
      <div className="section-intro"><p className="section-label">Execution record</p><h2>Follow the release.</h2>
        <p>Inspect approved payments, rejected requests, and how a reduced ceiling treats capital already committed.</p></div>
      <div className="scenario-list">
        {scenario.map(item => <a href={`/activity#${item.id}`} className="scenario-row" key={item.id}>
          <div><strong>{item.title}</strong><span>{item.detail}</span></div>
          <EvidencePill step={steps.find(step => step.id === item.id)} />
        </a>)}
      </div>
    </section>
  </main>;
}

function Recovery({ steps }: { steps: StepRecord[] }) {
  const [selected, select] = useState<Case>(() => casebook.find(item => '#' + item.id === location.hash) || casebook[0]);
  const [packet, setPacket] = useState<{ value: Packet; hash: string }>();
  const [problem, setProblem] = useState('');
  useEffect(() => {
    const update = () => select(casebook.find(item => '#' + item.id === location.hash) || casebook[0]);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    setPacket(undefined); setProblem('');
    void (async () => {
      const indexResponse = await fetch('/historical/index.json', { signal: abort.signal });
      if (!indexResponse.ok) throw new Error('Evidence manifest is unavailable.');
      const index: PacketIndex = await indexResponse.json();
      const entry = index.packets.find(item => item.id === selected.id);
      if (!entry || entry.path !== `/historical/${selected.id}.json`) throw new Error('The checkpoint manifest is invalid.');
      const response = await fetch(entry.path, { signal: abort.signal });
      if (!response.ok) throw new Error('The pinned packet could not be loaded.');
      const bytes = await response.arrayBuffer();
      const hash = await sha256(bytes);
      if (hash !== entry.sha256) throw new Error('The evidence digest did not verify.');
      if (!abort.signal.aborted) setPacket({ value: JSON.parse(new TextDecoder().decode(bytes)), hash });
    })().catch(error => { if (!abort.signal.aborted) setProblem(error.message); });
    return () => abort.abort();
  }, [selected]);
  const step = steps.find(item => item.id === selected.action && item.final);
  return <main id="main" className="shell secondary-page">
    <PageIntro kicker="Historical replay · April–May 2026" title="The path to recovery."
      text="Each checkpoint uses evidence published by its cutoff. The replay applies Sluvara policy to the Kelp bridge and Aave V3 Ethereum Core WETH scope." />
    <div className="recovery-grid">
      <nav aria-label="Recovery checkpoints" className="timeline">
        {casebook.map(item => <a href={`#${item.id}`} key={item.id} aria-current={item.id === selected.id ? 'step' : undefined}>
          <span className="timeline-dot" /><div><time>{item.date}</time><strong>{item.title}</strong><span>{item.tier} · {item.cap}</span></div>
        </a>)}
      </nav>
      <article className="surface checkpoint">
        <div className="panel-top"><p className="section-label">{selected.date}</p><EvidencePill step={step} /></div>
        <h2>{selected.title}</h2><p>{selected.text}</p>
        <div className="checkpoint-result"><span>{step?.decision ? 'Policy ceiling' : 'Policy target'}</span><strong>{selected.cap}</strong>
          <span>{step?.decision ? `Consensus outcome · ${step.decision.outcome}` : step?.status || 'Demonstration policy'}</span></div>
        {step?.decision && <dl className="findings">{Object.entries(step.decision.findings).map(([key, [value, anchor]]) =>
          <div key={key}><dt>{key.replaceAll('_', ' ')}</dt><dd>{value}{anchor && <small>{anchor}</small>}</dd></div>)}</dl>}
        {step?.parent && <div className="text-links"><a href={txLink(step.parent)}>{step.decision ? 'Finalized decision' : 'Review receipt'}</a><a href={`/verification/receipts/${step.id}.json`}>Raw record</a></div>}
        <h3>Source evidence</h3>
        {problem && <p role="alert" className="inline-note">{problem}</p>}
        {!packet && !problem && <p role="status" className="quiet">Checking packet integrity…</p>}
        {packet && <>
          <p className="small quiet">Cutoff {dateTime(packet.value.cutoff)}</p>
          <div className="source-list">{packet.value.items.map(item => <details key={item.id}>
            <summary><span>{item.title}</span><span className="small">{item.kind}</span></summary>
            <p>{item.body}</p><p className="mono small">{item.revision}</p>
            <a href={item.url}>Open original source</a>
          </details>)}</div>
          <p className="mono digest">SHA-256 {packet.hash}</p>
          <a href={`/historical/${selected.id}.json`} download>Download verified packet</a>
        </>}
      </article>
    </div>
  </main>;
}

function Facility({ archive }: { archive?: Verification }) {
  const address = archive?.contract || null;
  const [data, setData] = useState<{ config: FacilityConfig; state: FacilityState }>();
  const [status, setStatus] = useState<'loading' | 'online' | 'archived'>('loading');
  function refresh() {
    if (!address) return;
    setStatus('loading');
    void import('./chain.ts').then(({ currentFacility }) => currentFacility(address)).then(result => {
      if (archive?.config?.facility !== result.config.facility
        || (archive.historicalRevision ?? archive.sourceRevision) !== result.config.revision) throw new Error('Unexpected facility identity');
      setData(result); setStatus('online');
    }).catch(() => { setData(undefined); setStatus('archived'); });
  }
  useEffect(refresh, [address]);
  const state = data?.state || archive?.state;
  const config = data?.config || archive?.config;
  const delivered = confirmedAmount(archive?.steps || []);
  const pending = state ? BigInt(state.committed) - delivered : 0n;
  const stateLabel = status === 'online' ? 'Live finalized state' : 'Archived execution';
  return <main id="main" className="shell secondary-page">
    <PageIntro kicker="Capital facility" title="The release ceiling."
      text="The contract reserves capacity when a request is committed. Only a credited SEND and reconciled balances count as confirmed delivery." />
    <div className="facility-grid">
      <CapitalFlow steps={archive?.steps || []} controlledState={state} label={state ? stateLabel : undefined} />
      <div className="surface balance-sheet">
        <div className="panel-top"><p className="section-label">Facility ledger</p><span className="small">{address ? (status === 'loading' ? 'Checking RPC…' : stateLabel) : 'Awaiting deployment'}</span></div>
        {state ? <dl>
          {[
            ['Initial principal', state.principal], ['Contract balance', state.native_balance], ['Authorized ceiling', state.ceiling],
            ['Cumulative committed', state.committed], ['Confirmed delivery', delivered],
            ['Pending or unresolved', pending > 0n ? pending : 0n], ['Available capacity', state.available], ['Excess commitment', state.excess],
          ].map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{label(value)}</dd></div>)}
        </dl> : <p className="inline-note">Finalized ledger entries will appear here when the facility is funded.</p>}
        {address && <div className="text-links"><a href={addressLink(address)}>Contract explorer</a><button type="button" className="text-button" onClick={refresh} disabled={status === 'loading'}>Refresh live data</button></div>}
        {status === 'archived' && address && <p className="quiet small">Studio is unavailable or may have reset. The ledger shows the captured run.</p>}
        {state?.restriction && <p className="inline-note warning">Guardian restriction active. Earlier commitments count against the reduced ceiling.</p>}
      </div>
    </div>
    {address && state && config && <Suspense fallback={<p role="status">Loading allocation controls…</p>}>
      <AllocationDesk address={address} config={config} state={state} online={status === 'online'} onSettled={refresh} />
    </Suspense>}
  </main>;
}

function ReceiptDetails({ entry }: { entry: StepRecord }) {
  return <div className="event-body">
    {entry.id === 'locked-initial' && <p>The first leader returned malformed JSON. The failed review left the funded facility locked without a new decision.</p>}
    {entry.id === 'limited' && !entry.decision && <p>The final consensus outcome was UNDETERMINED. Finalized contract storage retained LOCKED and zero capacity.</p>}
    {entry.decision && <p>Outcome <strong>{entry.decision.outcome}</strong> · Generation {entry.decision.generation} · Scope {entry.decision.scope}.</p>}
    {entry.delivery && <><dl className="event-ledger">
      <div><dt>Contract balance</dt><dd>{label(entry.delivery.before.contractWei)} → {label(entry.delivery.after.contractWei)}</dd></div>
      <div><dt>Recipient balance</dt><dd>{label(entry.delivery.before.recipientWei)} → {label(entry.delivery.after.recipientWei)}</dd></div>
      <div><dt>Exact credit</dt><dd>{gen(entry.delivery.amountWei)} GEN</dd></div>
    </dl><p className="mono break">Allocation {entry.record?.id}<br />Recipient {entry.delivery.recipient}</p></>}
    {entry.id === 'over-cap' && entry.before && entry.after && <p>The contract rejected the request. The reserve stayed at {label(entry.before.contractWei)} and the recipient stayed at {label(entry.before.recipientWei)}.</p>}
    {entry.id === 'downgrade' && entry.state && <dl className="event-ledger"><div><dt>New ceiling</dt><dd>{label(entry.state.ceiling)}</dd></div>
      <div><dt>Committed</dt><dd>{label(entry.state.committed)}</dd></div><div><dt>Available</dt><dd>{label(entry.state.available)}</dd></div>
      <div><dt>Above ceiling</dt><dd>{label(entry.state.excess)}</dd></div></dl>}
    <div className="text-links">{entry.parent && <a href={txLink(entry.parent)}>Parent receipt</a>}
      {entry.delivery && <a href={txLink(entry.delivery.id)}>Credited SEND</a>}
      <a href={`/verification/receipts/${entry.id}.json`} download>Download record</a></div>
  </div>;
}

function Activity({ steps, checkedAt }: { steps: StepRecord[]; checkedAt?: string }) {
  const [current, setCurrent] = useState(() => location.hash.slice(1));
  useEffect(() => {
    const update = () => setCurrent(location.hash.slice(1));
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  useEffect(() => { if (current && steps.length) document.getElementById(current)?.scrollIntoView(); }, [current, steps.length]);
  return <main id="main" className="shell secondary-page">
    <PageIntro kicker="Activity" title="Every movement, accounted for."
      text="Finalized policy decisions, allocation commitments, and separately confirmed transfer records from the facility." />
    <section className="activity-log surface" aria-label="Finalized activity">
      <div className="panel-top"><p className="section-label">{steps.length ? 'Archived execution' : 'Execution record'}</p>
        <div className="text-links"><a href="/verification/index.json">Verification index</a>
          {checkedAt && <a href="/verification/reconciliation.json" download>Download reconciliation</a>}</div></div>
      {steps.length === 0 ? <p className="inline-note">The facility has no published finalized transactions yet.</p>
        : steps.filter(entry => entry.final).map(entry => <details className="activity-row" id={entry.id} key={entry.id} open={current === entry.id || undefined}>
          <summary><span><strong>{entry.title}</strong>{entry.parent && <small className="mono">{short(entry.parent)}</small>}</span><EvidencePill step={entry} /></summary>
          <ReceiptDetails entry={entry} />
        </details>)}
    </section>
  </main>;
}

function Verify({ archive }: { archive?: Verification }) {
  return <main id="main" className="shell secondary-page verify-page">
    <PageIntro kicker="Wallet-free verification" title="Verify the release."
      text="Inspect the same evidence and transfers the facility used. The replay evaluates historical remediation within a specified scope." />
    <div className="verify-grid">
      <article className="surface verify-card"><h2>1. Read the evidence</h2><p>Open the three historical checkpoints. Each packet has a source list, a cutoff, and a SHA-256 fingerprint.</p><a href="/recovery">Open recovery timeline</a></article>
      <article className="surface verify-card"><h2>2. Follow both transfers</h2><p>Check each successful allocation, then follow its separate SEND. Match the sender, recipient, value, and credit flag.</p><div className="text-links"><a href="/activity#limited-delivery">First payment</a><a href="/activity#restored-delivery">Second payment</a></div></article>
      <article className="surface verify-card"><h2>3. Reconcile the limits</h2><p>The over-cap request should leave both balances unchanged. The guardian demonstration lowers the ceiling to 25 units after 30 units were committed.</p><div className="text-links"><a href="/activity#over-cap">Rejected request</a><a href="/activity#downgrade">Downgrade record</a></div></article>
      <article className="surface verify-card"><h2>4. Check the source</h2><p>Reproduce the file hashes and receipt reads independently. Hosted Studionet uses real models, simulated consensus, simulated GEN, and resettable state.</p><div className="text-links"><a href="/verification/index.json" download>Download index</a>{archive?.checkedAt && <a href="/verification/reconciliation.json" download>Balance and fee reconciliation</a>}{archive?.contract && <a href={addressLink(archive.contract)}>Contract explorer</a>}</div></article>
    </div>
    <p className="figure-note">1 unit equals {gen(UNIT)} simulated GEN. The evidence describes historical scope and does not establish present-day market safety. Public-testnet verification and Studio-only eligibility remain open.</p>
  </main>;
}

function App() {
  const route = location.pathname.replace(/\/$/, '') || '/';
  const [archive, setArchive] = useState<Verification>();
  const [error, setError] = useState(false);
  useEffect(() => { void loadArchive().then(setArchive).catch(() => setError(true)); }, []);
  const steps = archive ? [...archive.steps.slice(0, 2), ...(archive.attempts || []), ...archive.steps.slice(2)] : [];
  const body = route === '/' ? <Overview steps={steps} contract={archive?.contract} />
    : route === '/recovery' ? <Recovery steps={steps} />
    : route === '/facility' ? <Facility archive={archive} />
    : route === '/activity' ? <Activity steps={steps} checkedAt={archive?.checkedAt} />
    : route === '/verify' ? <Verify archive={archive} />
    : <main id="main" className="shell secondary-page"><PageIntro kicker="Sluvara" title="Page unavailable." text="Open the overview to find the facility, recovery timeline, and activity." /><a href="/" className="button primary">Return to overview</a></main>;
  return <><a className="skip-link" href="#main">Skip to main content</a><Header path={route} />
    {error && <p role="alert" className="shell inline-note">The verification archive is unavailable. Reload the page to check again.</p>}
    {archive?.runStatus === 'paused' && <div className="shell"><p className="inline-note warning">The demonstration paused after an undetermined review. <a href="/activity#limited">Inspect the receipt.</a></p></div>}
    {body}<Footer archive={archive} /></>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
