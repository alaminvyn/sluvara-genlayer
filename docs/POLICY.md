# Recovery policy

Sluvara demonstrates a treasury releasing an earmarked reserve after documented remediation. The evidence covers the April 2026 Kelp rsETH incident, the bridge backing for remote rsETH, and Aave V3 Ethereum Core WETH parameters. The capacity percentages are Sluvara's hypothetical demonstration policy.

| Stage | Evidence required | Cumulative capacity |
| --- | --- | ---: |
| LOCKED | An unresolved deficit and applied market restrictions within scope | 0% |
| LIMITED | Supported partial recovery and an executed refill linked to the operator statement | 25% |
| RESTORED | Operational closure, a linked executed refill, and executed restoration of the specified WETH parameters | 100% |
| REVIEW | The pinned packet does not substantiate an admissible stage | No new spending |

Assess published facts only through the packet cutoff. Validate the repository commit, bytes, digest, scope, and timestamps before model evaluation. Announcements can establish the operator's intent or an operational milestone. Receipts establish actual execution. A statement naming a transaction must match that transaction. Without a hash, the executed refill must precede the statement by at most 36 hours, and validators must find independent contextual support for the match.

The contract assigns stable question and evidence IDs from the pinned packet. Each validator independently fetches the same bytes and evaluates the claims. Agreement requires the same derived tier and independent support for each exact source or source pair used by the leader. A validator can prefer another source and still agree if it also substantiates the leader’s source. The contract records the tier and material source IDs.

The contract calculates the cap using integer wei and floors the product of the initial principal and the stage basis points. Available capacity is the ceiling less all commitments, clamped at zero. A payment commitment consumes the requested amount even when its delivery is pending or uncertain. A restriction or review blocks new requests immediately. A confirmed decision expires after 24 hours of chain time. Only newer eligible evidence can reopen capacity after a restriction.

In the demonstration, 100 units are 0.00001 simulated GEN. Ten units are 0.000001 GEN. The guardian demonstration lowers the ceiling to 25 units after 30 units have been committed. New capacity is zero and the 5-unit excess remains visible.
