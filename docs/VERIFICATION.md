# Verified Hosted Studionet execution

Sluvara’s corrected facility deployed, received its approved principal, and finalized an April LOCKED decision. The May review ended with undetermined consensus, leaving the facility LOCKED with 0 available and 0 committed. No corrected facility allocation was attempted or delivered.

- Facility [0xd858d3f26A6dbBd2Da90Be57222a7494D93FE642](https://explorer-studio.genlayer.com/address/0xd858d3f26A6dbBd2Da90Be57222a7494D93FE642)
- Signer `0xf6dBF59cCaA56D044c3e7Bb72a136B96C277d52B`
- Approved recipient `0xD62c747bC929025ea2b337Da8dfFf8c95d84A265`
- [Corrected contract revision](https://github.com/alaminvyn/sluvara-genlayer/blob/e6849a78530eee9c7056812c4ccdc7b2a58e468c/contracts/sluvara.py) · SHA-256 `788ba84c40089f7f53984949d68ce25264010aef482f27a6981ff3d265951530`

| Operation | Verified outcome | Deposit in simulated GEN |
| --- | --- | ---: |
| [Deploy](https://explorer-studio.genlayer.com/tx/0x0534bbda9877dc43bb64b6c0fe6ea7a51c1772ecc7583c18e9eb6105bf4ae8c2) | Finalized, deployed bytes matched pinned source | 0.075000000000018429 |
| [Fund](https://explorer-studio.genlayer.com/tx/0x5c583456e297aafac7f9cd2e7590dc9cb5ab6cbe61adcd43b3084c9383cab3f3) | Finalized, 0.00001 simulated GEN credited to the facility | 0.075000000000018429 |
| [April review](https://explorer-studio.genlayer.com/tx/0xf8dfd0adea6daca7e298eca286c9533311a319688ebae54c43eea1147fa662d4) | Consensus accepted. Finalized decision LOCKED, generation 1. | 0.100000000000021017 |
| [May review](https://explorer-studio.genlayer.com/tx/0x819558d7f4400373a6fdd6d84a85df70dfde81363eb00ad8396dc4996c22a1c4) | Finalized with an UNDETERMINED consensus outcome. No stored May decision. | 0.100000000000021017 |

The funding snapshot and later independent balance read show the facility at 10,000,000,000,000 wei and the recipient at 1,000,000,000,000 wei. The recipient amount is fully attributable to the separate custody prototype. The corrected history has four parent records and zero SENDs. Total corrected deposits are 0.350000000000078892 GEN. Studio receipt refunds bring its net protocol fees to 0.000394965000004523 GEN. The principal is accounted for separately.

See the [independent reconciliation](../public/verification/reconciliation.json), [verification index](../public/verification/index.json), [raw finalized receipts](../public/verification/receipts/), and [finalized storage read](../evidence/production-v2/limited-finalized-state.json). The archived custody prototype independently proves one prior native SEND; the assets and receipts belong to the [separate custody gate](../evidence/custody_audit.json).

## May consensus diagnosis

The [first two rounds](../evidence/production-v2/limited-undetermined-rpc.json) show a specific failure in each round.

1. The first leader returned `INVALID_MODEL_ANCHOR` from the typed findings check. That error covers an anchor on an absent or unclear field, an unknown source ID, or a source of a disallowed kind. The raw model response is absent from the model telemetry, so the exact field cannot be recovered.
2. The rotated leader returned LIMITED, citing the Kelp update for partial recovery and the adapter transfer for the matching refill. The round ended with two agree and three disagree. The disagreeing receipts flag nondeterministic equivalence slot 0. The May packet has just one allowed bridge source and one eligible chain receipt for the decisive fields, so a different valid citation cannot explain the vote. The three validators’ independent findings are unavailable. The retained outer LIMITED execution mirrors the leader result even though consensus did not adopt it.

The immutable deployment cannot change its model prompt or evidence bytes. A targeted source correction should separately validate decisive claims, give the model the exact eligible item IDs for each claim, and keep unknown or unsupported decisive findings from opening capacity. Fields immaterial to a tier should not cause an invalid-anchor error. Validators still need to evaluate independently whether the operator statement substantiates the exact transfer. Rehearsal should include the actual two-item May packet, invalid anchors on unused fields, and contrasting statements about otherwise identical executed events.

One more rotated review using the previously verified quote of 0.100000000000021017 GEN, followed by the planned six remaining operations, would bring cumulative deposits to 1.275000000000291963 GEN. The owner-approved aggregate cap is 1.20 GEN, and another review would need separate approval. A fresh corrected deployment with all ten operations under the previous fee plan would estimate 1.525000000000349838 GEN in cumulative deposits and another 0.00001 GEN principal. The existing V1 and V2 reserves each remain locked. No financial action is pending.
