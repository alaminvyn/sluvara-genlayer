import { useState } from 'react';
import type { FacilityState, StepRecord } from './chain.ts';
import { confirmedAmount } from './archive.ts';
import { BPS, units, type Stage } from './domain.ts';

const checkpoints = [
  { id: 'locked', name: 'Locked', stage: 'LOCKED' },
  { id: 'limited-delivery', name: 'Limited', stage: 'LIMITED' },
  { id: 'restored-delivery', name: 'Restored', stage: 'RESTORED' },
  { id: 'downgrade', name: 'Downgrade', stage: 'LIMITED' },
] as const;
type Checkpoint = typeof checkpoints[number];
const value = (amount: string | number | bigint | null) => amount === null ? '—' : units(amount);

function share(numerator: bigint, denominator: bigint) {
  return denominator > 0n ? Number((numerator * 10_000n) / denominator) / 10_000 : 0;
}

export function CapitalFlow({ steps, controlledState, label }: { steps: StepRecord[]; controlledState?: FacilityState; label?: string }) {
  const [pick, setPick] = useState('');
  const active = checkpoints.find(item => item.id === pick)
    || [...checkpoints].reverse().find(item => steps.some(step => step.id === item.id && step.final))
    || checkpoints[1];
  const recordIndex = steps.findIndex(step => step.id === active.id && step.final);
  const record = recordIndex >= 0 ? steps[recordIndex] : undefined;
  const state = controlledState || record?.state;
  const stage: Stage = state?.stage || active.stage;
  const principal = state ? BigInt(state.principal) : 0n;
  const delivered = state ? confirmedAmount(controlledState ? steps : steps.slice(0, recordIndex + 1)) : null;
  const committed = state ? BigInt(state.committed) : null;
  const remaining = state ? BigInt(state.available) : null;
  const pending = committed !== null && delivered !== null ? (committed > delivered ? committed - delivered : 0n) : null;
  const cap = state ? share(BigInt(state.ceiling), principal) : BPS[stage] / 10000;
  const deliveryShare = delivered === null ? 0 : share(delivered, principal);
  const availableShare = remaining === null ? 0 : share(remaining, principal);
  const pendingShare = pending === null ? 0 : share(pending, principal);
  const isRestricted = Boolean(state?.restriction || state?.review_required);
  const descriptor = label || (record ? 'Historical checkpoint' : 'Policy preview');
  const marker = isRestricted || stage === 'LOCKED' ? 'restricted' : stage === 'LIMITED' ? 'limited' : 'restored';

  return <figure className="flow-panel" aria-label="Capital flow from funded reserve through the Sluvara policy ceiling to the recipient">
    <div className="flow-head">
      <div><span className="flow-heading">Capital flow</span><span className="flow-caption">{descriptor}</span></div>
      <span className={`flow-stage ${marker}`}><i />{isRestricted ? 'Restricted' : stage.toLowerCase()}</span>
    </div>
    <div className="flow-canvas">
      <svg viewBox="0 0 600 244" role="img" aria-label={`Sluvara policy ceiling ${Math.round(cap * 100)} percent.${delivered === null ? '' : ` Confirmed delivery ${units(delivered)} units.`}`}>
        <defs>
          <pattern id="flow-grid" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#A998D8" opacity=".22" /></pattern>
        </defs>
        <rect width="600" height="244" fill="url(#flow-grid)" />
        <path d="M19 23h562M19 215h562" stroke="#493a61" strokeWidth="1" />
        <path d="M24 56h10m-5-5v10M566 188h10m-5-5v10" stroke="#8270a4" opacity=".65" />
        <path d="M86 121C153 121 155 101 217 101H301C377 101 389 117 463 117H524" fill="none" stroke="#45335e" strokeWidth="52" strokeLinecap="butt" />
        <path d="M86 121C153 121 155 101 217 101H301C377 101 389 117 463 117H524" fill="none" stroke="#62478a" strokeWidth="1" strokeDasharray="4 5" />
        <path d="M86 121C153 121 155 101 217 101H301C377 101 389 117 463 117H524" fill="none" stroke="#9576fa" strokeOpacity={cap ? .87 : 0} strokeWidth={Math.max(0, cap * 46)} className="flow-width" />
        <path d="M300 102H326C394 102 396 173 465 173H524" fill="none" stroke="#C9B9FF" strokeOpacity={availableShare ? .9 : .14} strokeWidth={availableShare ? 3 + availableShare * 24 : 2} className="flow-width" strokeDasharray={availableShare ? undefined : '3 5'} />
        <path d="M304 101H346C393 101 405 116 463 116H524" fill="none" stroke="#F46D47" strokeOpacity={deliveryShare ? 1 : 0} strokeWidth={deliveryShare ? 4 + deliveryShare * 38 : 0} className="flow-width" />
        {pendingShare > 0 && <path d="M310 105H342C401 105 408 145 469 145H524" fill="none" stroke="#FFD1BD" strokeDasharray="3 6" strokeWidth={2 + pendingShare * 22} className="flow-width" />}
        <rect x="56" y="59" width="29" height="124" rx="2" fill="#c9b9ff" />
        <path d="M62 72h17m-17 13h17m-17 13h17m-17 13h17m-17 13h17m-17 13h17m-17 13h17m-17 13h17m-17 13h17" stroke="#7b63b6" strokeWidth="1.25" />
        <rect x="282" y="47" width="23" height="139" rx="2" fill={isRestricted ? '#F46D47' : '#cfbbff'} />
        <path d="M293 56v120" stroke="#3F2E55" strokeWidth="2" strokeDasharray="2 5" />
        <path d="M268 189h51m-25 0v10" stroke="#a691ce" opacity=".7" />
        <rect x="524" y="93" width="24" height="49" rx="2" fill={deliveryShare ? '#F46D47' : '#675780'} />
        <rect x="524" y="159" width="24" height="27" rx="2" fill={availableShare ? '#C9B9FF' : '#433653'} />
        <circle key={`${active.id}-${delivered}`} className={deliveryShare ? 'flow-arrival' : ''} cx="554" cy="117" r={deliveryShare ? 4 : 0} fill="#ffb096" />
      </svg>
    </div>
    <dl className="flow-ledger">
      <div><dt>Reserve funded</dt><dd>{value(state?.funded ? principal : null)} <small>{state?.funded ? 'u' : ''}</small></dd></div>
      <div><dt>Sluvara policy ceiling</dt><dd>{state ? value(state.ceiling) : `${Math.round(cap * 100)}%`} <small>{state ? 'u' : ''}</small></dd></div>
      <div><dt>Credited</dt><dd className={delivered ? 'warm' : ''}>{value(delivered)} <small>{delivered !== null ? 'u' : ''}</small></dd></div>
    </dl>
    {!controlledState && <div className="flow-tabs" aria-label="Capital history checkpoints">{checkpoints.map((checkpoint: Checkpoint) =>
      <button type="button" key={checkpoint.id} aria-pressed={active.id === checkpoint.id} onClick={() => setPick(checkpoint.id)}>{checkpoint.name}</button>)}</div>}
  </figure>;
}
