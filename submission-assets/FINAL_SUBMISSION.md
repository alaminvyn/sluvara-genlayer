# Sluvara submission package

**CONDITIONAL GO.** The corrected demonstration passed independent verification. Studio-only submission eligibility remains unresolved.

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

- [Public site](https://sluvara.vercel.app/) · [Wallet-free verification](https://sluvara.vercel.app/verify)
- [Production frontend revision](https://github.com/alaminvyn/sluvara-genlayer/tree/7b77b5fb8108bea1b21a070743037ccdb9eb3f3e)
- [Public source repository](https://github.com/alaminvyn/sluvara-genlayer)
- [Deployed V3 source revision](https://github.com/alaminvyn/sluvara-genlayer/blob/1cb25c2e80e40778efd41fcb8748b67890f38db3/contracts/sluvara.py)
- [Verified facility explorer](https://explorer-studio.genlayer.com/address/0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68)
- [Finalized decisions, allocations, rejection, and downgrade](../docs/VERIFICATION.md)
- [10-unit credited SEND](https://explorer-studio.genlayer.com/tx/0x38aa2cc43c46b52f69218df76e0e628b0c7eef1897bdd5a4a005b1316191174a)
- [20-unit credited SEND](https://explorer-studio.genlayer.com/tx/0x564e3ded17bf2eb10b3ae02e7a544de72184728213e6fb38c1bf8bbaad0a9f20)
- [Independent balance and fee reconciliation](../public/verification/reconciliation.json)

## Network and limitations

Hosted Studionet 61999 uses real model calls, simulated consensus, simulated GEN, and resettable state. The historical evidence is scoped to the replay. The Sluvara tiers are demonstration policy. Public-testnet execution and Studio-only submission eligibility remain unverified. [Final quality audit](../docs/QUALITY_GATE.md)
