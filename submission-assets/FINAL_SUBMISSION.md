# Sluvara submission package

**HOLD.** This package is a draft. The corrected facility finalized deployment, funding and April LOCKED. May consensus was undetermined, and the two corrected-facility deliveries remain unverified.

Project name **Sluvara**

Portal logo [project-logo.png](project-logo.png) · 1024 × 1024 · transparent PNG · 7,206 bytes

Recommended tags **DeFi** (primary) and **AI** or **Intelligent Contracts** (secondary), subject to the portal’s available tags.

## One-liner

Sluvara uses GenLayer consensus to turn DeFi recovery evidence into treasury spending limits, with separately verified capital delivery.

## Description

After a DeFi incident, a treasury needs evidence to decide when restricted capital can move again. Sluvara replays the Kelp rsETH and Aave V3 Ethereum Core WETH recovery. GenLayer validators independently evaluate time-bounded evidence. A deterministic contract applies 0%, 25%, or 100% cumulative release ceilings, authorizes fixed recipients, and preserves commitments after a downgrade. Each confirmed allocation is checked using a separate credited SEND and reconciled balances. The replay uses Hosted Studionet’s simulated GEN and consensus.

## Wallet-free reviewer instructions

1. Open **Recovery** and compare the three historical decisions with the conflicting packet.
2. Open **Activity** and inspect each allocation’s parent receipt, credited SEND, and before-and-after balances. Download the reconciliation.
3. Inspect the rejected 16-unit request and guardian downgrade. Open **Facility** to see the final ceiling and remaining capacity.

## Expected verification outcome

The replay reaches LOCKED, LIMITED, and RESTORED. A 10-unit and a 20-unit allocation each produce a separate credited SEND. The 16-unit over-cap request moves no principal. The guardian lowers the ceiling to 25 units after 30 are committed, leaving zero available and five above the ceiling. Conflicting evidence requires review and grants no capacity.

## Publication records

- [Public source repository](https://github.com/alaminvyn/sluvara-genlayer)
- [Pinned corrected contract source](https://github.com/alaminvyn/sluvara-genlayer/blob/e6849a78530eee9c7056812c4ccdc7b2a58e468c/contracts/sluvara.py)
- [Corrected facility explorer](https://explorer-studio.genlayer.com/address/0xd858d3f26A6dbBd2Da90Be57222a7494D93FE642)
- [Finalized April LOCKED decision](https://explorer-studio.genlayer.com/tx/0xf8dfd0adea6daca7e298eca286c9533311a319688ebae54c43eea1147fa662d4)
- [May review with undetermined consensus](https://explorer-studio.genlayer.com/tx/0x819558d7f4400373a6fdd6d84a85df70dfde81363eb00ad8396dc4996c22a1c4)
- [Independent reconciliation of the paused run](../public/verification/reconciliation.json)
- Live website and production frontend revision are pending. The allocation, rejection, downgrade, and conflicting-evidence transactions were never sent.

## Network and limitations

Hosted Studionet 61999 uses real model calls, simulated consensus, simulated GEN, and resettable state. The historical evidence is scoped to the replay. The Sluvara tiers are demonstration policy. Public-testnet execution and Studio-only submission eligibility remain unverified.
