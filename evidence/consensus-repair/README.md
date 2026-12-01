# Targeted consensus repair

**Stage 1 passed.** The newly deployed facility `0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68` has finalized LOCKED and LIMITED decisions at generations 1 and 2. May’s first leader returned REVIEW. The approved rotation accepted LIMITED with three agreeing votes and no disagreeing votes in the final panel. Finalized storage and direct balances confirm zero funding, commitments, availability, and SENDs. Both previous reserves and the recipient’s balance match their preflight values. [Independent Stage 1 verification](stage1-verification.json)

**Stage 2 passed after separate approval.** Both allocations have separate credited SENDs and reconcile to the final facility and recipient balances. The [complete run](../../docs/VERIFICATION.md) records all ten finalized parents, the approved fees, and the final zero-capacity state.

The May 14 receipt shows two distinct failures. The first leader returned `INVALID_MODEL_ANCHOR` because V2 required model-written citation IDs and validated every field before selecting the material claims. The raw model reply is absent, so the invalid field is unknown. The rotated leader returned LIMITED. The final panel voted two agree and three disagree at the nondeterministic assessment. The May packet has one eligible source pair for LIMITED, and the receipt does not expose the validators’ independent judgments.

[The local candidate](../../contracts/sluvara.py) assigns question and reference IDs from the pinned packet. It filters refill pairs by timestamp and explicit transaction hash, when supplied. Models independently assess fixed claims about those sources. Unsupported decisive claims, unresolved contradictions, or insufficient scope produce REVIEW. The validator checks the same derived outcome and independently substantiates each exact source or source pair cited for the decisive claims. A different preferred witness can pass when the validator also supports the leader’s witness. Whole-object corruption, duplicate keys and unknown question IDs fail validation. An unusable answer for an irrelevant question does not fail the review.

The class-level code difference is confined to `review`. Funding, authorization, stage basis points, 24-hour expiry, allocation, native SEND and downgrade logic are identical to V2. V2’s source, reserves, and receipts remain pinned and published. Its contract exposes no upgrade mechanism. A separate deployment is required to run this implementation on-chain.

## Regression and rehearsal results

- GenVM lint and SDK validation passed. All 31 direct regressions passed, including format variation for all four outcomes, malformed responses, conflicting and unsupported evidence, validator confirmation of specific source pairs, and the existing financial safeguards.
- The [unsigned Hosted Studionet rehearsal](unsigned-rehearsal.json) used exact candidate SHA-256 `db7590ba70c67650265bab59b29e342838fe65e1d8ed49236c2b96b07c468de4`. Independent fetches and model assessments returned LOCKED, LIMITED, RESTORED and REVIEW on their respective pinned packets. Both directions of the Equivalence Principle passed. Each report compares GenVM stdout with the decoded nondeterministic return.
- An [unsigned semantic contrast](semantic-contrast-unsigned.json) held the candidate IDs, timestamps, transaction reference and executed records fixed. It changed only an in-memory copy of the official statement to a labeled synthetic statement about earmarked funding. GenVM returned RESTORED for the authentic statement and REVIEW for the synthetic statement. The pinned evidence files were unchanged.
- A [second unsigned LIMITED rehearsal](preview-limited-unsigned.json) passed on the official Studio development preview. The two environments identified different profiles in the same model family. Live cross-provider consensus remains unverified. No custom validator configuration or transaction was submitted. [GenLayer Studio simulation code](https://github.com/genlayerlabs/genlayer-studio/blob/main/backend/protocol_rpc/endpoints.py#L1355-L1375)

Reproduce the stable rehearsal after setting up the pinned Python dependencies.

```sh
python scripts/rehearse.py e6849a78530eee9c7056812c4ccdc7b2a58e468c /tmp/sluvara-unsigned-rehearsal.json --local-source
```

## Stage 1 execution and Stage 2 proposal

The [original read-only quotes](fee-budget.json) and [refreshed Stage 2 quotes](stage2-fee-quote.json) recorded the existing public signer and recipient on Hosted Studionet 61999. One unit equals 0.0000001 simulated GEN. Stage 1 and Stage 2 received separate approvals and both succeeded.

| Stage | Owner-signed operation | Principal attached | Protocol deposit |
| --- | --- | ---: | ---: |
| 1 | Deploy a separate facility | 0 | 0.075000000000018429 |
| 1 | April LOCKED review, one leader rotation available | 0 | 0.100000000000021017 |
| 1 | May LIMITED review, one leader rotation available | 0 | 0.100000000000021017 |
| 2 | Fund 100 units | 0.00001 | 0.075000000000018429 |
| 2 | Allocate 10 units | 0 | 0.075000000000018429 |
| 2 | Demonstrate rejection of a 16-unit request | 0 | 0.075000000000018429 |
| 2 | May RESTORED review, one leader rotation available | 0 | 0.100000000000021017 |
| 2 | Allocate 20 units | 0 | 0.075000000000018429 |
| 2 | Guardian downgrade | 0 | 0.075000000000018429 |
| 2 | Conflicting-evidence REVIEW, one leader rotation available | 0 | 0.100000000000021017 |

All amounts are simulated GEN. Actual Stage 1 deposits totaled 0.275000000000060463, bringing cumulative deposits to 0.950000000000215659. Net Stage 1 protocol fees after refunds were 0.000316858500003467. Stage 2 requires 0.575000000000134179 more in deposits and 0.00001 in principal. If approved and completed at those quotes, cumulative deposits would reach 1.525000000000349838. The original cap is short by 0.325000000000349838. A revised cap of 1.53 would leave 0.004999999999650162 and retain the 0.12 per-transaction ceiling.

The owner approved Stage 2 funding, seven signatures, and the 1.53 cumulative cap. LIMITED and fee freshness were checked immediately before funding. Both prior demonstration reserves each still hold 0.00001 simulated GEN.
