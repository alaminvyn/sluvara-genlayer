# Settlement reconciliation

The contract tracks cumulative committed principal. A commitment consumes capacity before the contract schedules the transfer for parent finalization. Pending or uncertain transfers keep consuming capacity. The verifier records confirmed delivery only when the separate SEND has credited the exact recipient.

Each allocation is checked against the following records.

| Record | Verification |
| --- | --- |
| Parent | Finalized method, successful execution, exact calldata, expected signer and facility, and a matching stored allocation ID |
| SEND | Separate finalized native transfer, linked to the parent, with the exact sender, recipient, and integer wei amount, and `value_credited: true` |
| Balances | The reserve delta equals the transfer and the recipient delta equals its credit. Histories isolate the parent and SEND. The recipient nonce stays unchanged. |
| Protocol fees | Compare the deposit with the presign quote, then check the fee refund reported by Studio. Keep funding principal in a separate column. |

The operator records the start and completion time of each group of RPC observations. These read groups are bounded by time rather than atomic block snapshots. Rechecking the live histories and reconciling backward from the final balances corroborates the archived balance observations. The recipient already held a separate custody-test credit, which is outside the demonstration’s allocation total.

To reproduce the checks while the facility and transactions are present in Studio, run the following from the repository root with the pinned JavaScript dependencies installed.

```sh
node scripts/reconcile.mjs evidence/production-v3/stage2-wallet-session.json
```

The command makes read-only RPC calls and refreshes the local verification archive on success. A Studio reset can prevent live reproduction. Published receipt JSON and the reconciliation record retain the bytes and observation times captured before any reset.

The contract has no clawback or administrative withdrawal path. A guardian restriction stops future allocations as dictated by the reduced ceiling. A transfer that was already scheduled can still settle.
