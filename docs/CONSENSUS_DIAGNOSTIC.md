# First facility and consensus correction

The first demonstration contract `0x1aC1637B5c7743125f67136aaD058a4C87BbE62c` deployed and received 100 units, equivalent to 0.00001 simulated GEN. Its immutable source is commit `fef71bf34b4daaa3cf02eb21419eec6d93126064`.

- The [initial April review](https://explorer-studio.genlayer.com/tx/0xb77b5bc46dbbb1145fccf858f4b6aa5c62872a47836ec1b7cb4495ee778a1b92) reached an undetermined round after the leader's GenVM JSON decoder reported extra data. No normalized leader findings were available for comparison.
- The [rotated retry](https://explorer-studio.genlayer.com/tx/0xbe1944deabcab6f73772727d6f3ce7945ab5050fdd4da7838219ab7b78b53ff5) had two leader attempts. Both leaders and each recorded disagreeing validator execution produced `LOCKED`, with nondeterministic disagreement at index zero. The leader envelopes differed in scope citations and in whether the rsETH reserve-freeze receipt was classified as market execution. Whole-envelope equality made these differences decisive even though neither could change the LOCKED policy result. Validator-specific findings are unavailable in the receipt, so the evidence attributes the failure to the strict comparison without assigning a particular field mismatch to individual validators.
- Finalized storage had no April decision, generation zero, zero commitments, and the full funded balance. The rotated receipt could report a leader return after finalization, so finalized state readback is necessary to establish that a policy decision took effect.

The [original readbacks and receipts](../evidence/production-v1/) remain part of the audit trail. The old facility has no administrative withdrawal path. Its simulated principal stays in that facility.

## Correction

The second policy parses one bounded model JSON object, accepting incidental surrounding formatting and rejecting duplicate keys, multiple objects, malformed fields, and unsupported evidence references. Independent validators re-fetch the pinned packet and derive the material findings. Scope is checked against the whole packet, and unrelated findings do not affect equivalence. When an alternate decisive citation is used, the validator independently checks whether the cited item supports the claim. Deterministic timing and explicit transaction references prevent the first-tranche statement from substantiating the later refill.

The change applies only to the semantic pipeline. Allocation authorization, finalized policy checks, freshness, caps, reservations, and native delivery rules are preserved. The corrected contract uses a separate facility and new simulated principal.
