# Verified Hosted Studionet execution

The independently verified demonstration passed. All ten approved parent transactions finalized. Two separate SENDs credited the fixed recipient, the over-cap request moved no funds, and the final REVIEW granted no new capacity.

- [V3 facility](https://explorer-studio.genlayer.com/address/0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68) · `0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68`
- Approved recipient `0xD62c747bC929025ea2b337Da8dfFf8c95d84A265`
- [Deployed source](https://github.com/alaminvyn/sluvara-genlayer/blob/1cb25c2e80e40778efd41fcb8748b67890f38db3/contracts/sluvara.py) · SHA-256 `db7590ba70c67650265bab59b29e342838fe65e1d8ed49236c2b96b07c468de4`
- Historical evidence revision `e6849a78530eee9c7056812c4ccdc7b2a58e468c`
- [Independent reconciliation](../public/verification/reconciliation.json) · [Raw receipt index](../public/verification/index.json)

## Parent transactions

| Operation | Result |
| --- | --- |
| [Deploy V3](https://explorer-studio.genlayer.com/tx/0xb5c8bbb65723e21af3828a224fe0e50a355bd756a836ea09d67733cf738d6c3e) | Source hash matched; initially unfunded |
| [April LOCKED](https://explorer-studio.genlayer.com/tx/0x763ec9fdf3c321b25c850172fab0803d34bc93549ebc0493f823f135463c03e6) | Accepted · generation 1 |
| [May LIMITED](https://explorer-studio.genlayer.com/tx/0xfd370880311da46b334d4c4ed034e2874b7e5f2f9e9da0ababbb02dcf027b87f) | Accepted · generation 2 |
| [Fund 100 units](https://explorer-studio.genlayer.com/tx/0x7e301bd431b4239b841bca3913eed7a5476e1914267686b96401ca4fcb769c69) | 100 units credited to the facility |
| [Allocate 10 units](https://explorer-studio.genlayer.com/tx/0x0ecf4bd8e0eb66ed33209af7f3581490665ff0d24037a10c623d059ed62f2f5e) | [Separate finalized credited SEND](https://explorer-studio.genlayer.com/tx/0x38aa2cc43c46b52f69218df76e0e628b0c7eef1897bdd5a4a005b1316191174a) |
| [Reject 16-unit request](https://explorer-studio.genlayer.com/tx/0x2f8668f32824969d1cd84b09767c687f98d64627fffb4b2d6f4366bed8c6f288) | Finalized with OUTSIDE_CAPACITY; no transfer |
| [May RESTORED](https://explorer-studio.genlayer.com/tx/0x1ade871b3d06428d848a10b5190936a5487f06fd6e4990bc0bd7cca61e97822f) | Accepted · generation 3 |
| [Allocate 20 units](https://explorer-studio.genlayer.com/tx/0xff41611b592e1f2ae84a92118089e650077deca6d3e54c690c9dacccb0c015e3) | [Separate finalized credited SEND](https://explorer-studio.genlayer.com/tx/0x564e3ded17bf2eb10b3ae02e7a544de72184728213e6fb38c1bf8bbaad0a9f20) |
| [Guardian downgrade](https://explorer-studio.genlayer.com/tx/0x51ce90617422bcfac753e96b638c19e0e887d9e3d5912984e65c00f7f78750c8) | Generation 4; ceiling 25, committed 30, capacity 0, excess 5 |
| [Conflicting evidence REVIEW](https://explorer-studio.genlayer.com/tx/0x055c9248f7ff6dfee1187555629324d3ffa8d47b6849a22bf82d57b4a574afd7) | Accepted · generation 5 · capacity 0 |

LIMITED, RESTORED and the final REVIEW each used one approved leader rotation. The rejected request finalized after consensus accepted the deterministic error.

## Settlement and balances

One unit equals 0.0000001 simulated GEN. The recipient held 10 units from the separate custody prototype before this run.

| Observation | Facility balance | Recipient balance |
| --- | ---: | ---: |
| After funding | 100 u | 10 u |
| After 10-unit SEND | 90 u | 20 u |
| After rejected 16-unit request | 90 u | 20 u |
| After 20-unit SEND and through final REVIEW | 70 u | 40 u |

- Allocation 1 ID `7d4e4307347778e370790e867e3f499ec5fe936b296b234550ce69edde830788` · credited 0.000001 simulated GEN. [SEND receipt](https://explorer-studio.genlayer.com/tx/0x38aa2cc43c46b52f69218df76e0e628b0c7eef1897bdd5a4a005b1316191174a)
- Allocation 2 ID `f031edd3b1abca471721f9ee40297a53f0f062e561084ac46326323d54d6f047` · credited 0.000002 simulated GEN. [SEND receipt](https://explorer-studio.genlayer.com/tx/0x564e3ded17bf2eb10b3ae02e7a544de72184728213e6fb38c1bf8bbaad0a9f20)

V3 fee deposits totaled 0.850000000000194642 simulated GEN. Studio refunds left net V3 protocol fees of 0.001122833500010991. Including the earlier V1 and V2 deposits, cumulative deposits were 1.525000000000349838, below the approved 1.53 cap. Funding principal was 0.00001 simulated GEN.

The previous contracts’ 0.00001 simulated GEN reserves were independently checked and remain intact. The earlier failures and the custody gate stay in the audit trail. [V2 diagnostic snapshot](https://github.com/alaminvyn/sluvara-genlayer/blob/39badd6fcbf00beb3671b09560933c3333c142e5/docs/VERIFICATION.md) · [Custody gate](../evidence/custody_audit.json)

Hosted Studionet 61999 uses real model calls, simulated consensus and simulated GEN. State is resettable. The archive retains the checked receipts and timestamped balance observations. Studio-only submission eligibility remains unresolved.
