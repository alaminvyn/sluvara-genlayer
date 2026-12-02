# Sluvara submission package

**CONDITIONAL GO.** The corrected demonstration passed independent verification. Studio-only submission eligibility remains unresolved.

Project name **Sluvara**

Portal logo [project-logo.png](project-logo.png) · 1024 × 1024 · transparent RGBA PNG · 14,930 bytes. The violet gate and coral release stroke appear in the [original SVG](../public/brand/logo.svg) and on the [social share card](https://sluvara.vercel.app/brand/social.png).

Recommended tags **DeFi** (primary) and **AI** or **Intelligent Contracts** (secondary), subject to the portal’s available tags.

## One-liner

Sluvara uses GenLayer consensus to turn DeFi recovery evidence into treasury spending limits, with separately verified capital delivery.

## Description

After a DeFi incident, a treasury needs evidence to decide when restricted capital can move again. Sluvara replays the Kelp rsETH and Aave V3 Ethereum Core WETH recovery. GenLayer validators independently evaluate time-bounded evidence. A deterministic contract applies 0%, 25%, or 100% cumulative release ceilings, authorizes fixed recipients, and preserves commitments after a downgrade. Each confirmed allocation is checked using a separate credited SEND and reconciled balances. The replay uses Hosted Studionet’s simulated GEN and consensus.

## Wallet-free reviewer instructions

1. Compare the three historical decisions with the conflicting packet. [Recovery](https://sluvara.vercel.app/recovery)
2. Open both payments and compare their parents, credited SENDs, and balance deltas. [10-unit release](https://sluvara.vercel.app/activity#limited-delivery) · [20-unit release](https://sluvara.vercel.app/activity#restored-delivery)
3. Inspect the rejected request, guardian downgrade, and final capacity. [Over-cap request](https://sluvara.vercel.app/activity#over-cap) · [Downgrade](https://sluvara.vercel.app/activity#downgrade) · [Facility](https://sluvara.vercel.app/facility)

## Expected verification outcome

The replay reaches LOCKED, LIMITED, and RESTORED. A 10-unit and a 20-unit allocation each produce a separate credited SEND. The 16-unit over-cap request moves no principal. The guardian lowers the ceiling to 25 units after 30 are committed, leaving zero available and five above the ceiling. Conflicting evidence requires review and grants no capacity.

## Publication records

- [Public site](https://sluvara.vercel.app/) · [Wallet-free verification](https://sluvara.vercel.app/verify)
- [Production frontend revision](https://github.com/alaminvyn/sluvara-genlayer/tree/3ec74aca29d5d8064fdeca5e0f2b1fbafd38d809) · [Deployment verification](../docs/DEPLOYMENT.md#production-release)
- [Public source repository](https://github.com/alaminvyn/sluvara-genlayer)
- [Deployed V3 source revision](https://github.com/alaminvyn/sluvara-genlayer/blob/1cb25c2e80e40778efd41fcb8748b67890f38db3/contracts/sluvara.py)
- [Verified facility explorer](https://explorer-studio.genlayer.com/address/0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68)
- [Historical evidence manifest](https://sluvara.vercel.app/historical/index.json) · [Raw receipt index](https://sluvara.vercel.app/verification/index.json)
- [Independent balance and fee reconciliation](https://sluvara.vercel.app/verification/reconciliation.json)

## Key receipts

- [LOCKED](https://explorer-studio.genlayer.com/tx/0x763ec9fdf3c321b25c850172fab0803d34bc93549ebc0493f823f135463c03e6) · [LIMITED](https://explorer-studio.genlayer.com/tx/0xfd370880311da46b334d4c4ed034e2874b7e5f2f9e9da0ababbb02dcf027b87f) · [RESTORED](https://explorer-studio.genlayer.com/tx/0x1ade871b3d06428d848a10b5190936a5487f06fd6e4990bc0bd7cca61e97822f) · [Conflicting-evidence REVIEW](https://explorer-studio.genlayer.com/tx/0x055c9248f7ff6dfee1187555629324d3ffa8d47b6849a22bf82d57b4a574afd7)
- [10-unit allocation](https://explorer-studio.genlayer.com/tx/0x0ecf4bd8e0eb66ed33209af7f3581490665ff0d24037a10c623d059ed62f2f5e) · [10-unit credited SEND](https://explorer-studio.genlayer.com/tx/0x38aa2cc43c46b52f69218df76e0e628b0c7eef1897bdd5a4a005b1316191174a)
- [20-unit allocation](https://explorer-studio.genlayer.com/tx/0xff41611b592e1f2ae84a92118089e650077deca6d3e54c690c9dacccb0c015e3) · [20-unit credited SEND](https://explorer-studio.genlayer.com/tx/0x564e3ded17bf2eb10b3ae02e7a544de72184728213e6fb38c1bf8bbaad0a9f20)
- [Over-cap rejection](https://explorer-studio.genlayer.com/tx/0x2f8668f32824969d1cd84b09767c687f98d64627fffb4b2d6f4366bed8c6f288) · [Guardian downgrade](https://explorer-studio.genlayer.com/tx/0x51ce90617422bcfac753e96b638c19e0e887d9e3d5912984e65c00f7f78750c8) · [All ten parent transactions](../docs/VERIFICATION.md)

## Network and limitations

Hosted Studionet 61999 uses real model calls, simulated consensus, simulated GEN, and resettable state. The historical evidence is scoped to the replay. The Sluvara tiers are demonstration policy. Public-testnet execution and Studio-only submission eligibility remain unverified. The public archive retains the checked evidence if Studio is unavailable. [Final quality audit](../docs/QUALITY_GATE.md)

Portal field check · one-liner 136/180 characters · description 546/1,000 · expected verification outcome 352/500.
