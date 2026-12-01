# Architecture

The project consists of an Intelligent Contract, a signed wallet workflow, a wallet-free React site, and an evidence archive. Independent deployments isolate incidents and reserves. The tested facility has the same wallet in the allocator and guardian roles. Deployments can select a separate guardian and one to eight fixed recipients.

1. The review method fetches a commit-pinned packet from its immutable catalog and assigns fixed identifiers to eligible evidence claims. Validators re-fetch the bytes, check the digest and cutoff, independently determine the tier and substantiate the decisive sources.
2. The operator funds the contract once with the exact configured principal. The demonstration waits for LOCKED and LIMITED to finalize before funding. Capacity stays zero while the facility is unfunded.
3. A request names the facility, incident, policy generation, unique request ID, allowlisted recipient, and amount. A finalized-storage view of the facility must agree with the generation and funding flag seen by the write.
4. The contract checks the policy, cash, and cumulative cap, then reserves the amount and consumes the request ID in the same execution that schedules the finalized native message.
5. The browser and independent capture process check the successful finalized parent, the credited SEND child, and both balance deltas. The on-chain commitment remains immutable independent of off-chain confirmation.

The website requests the live finalized state from the approved simulator address. The archived checkpoints carry their own proof and remain available if Studio is unavailable or resets. The public desk only exposes signing after finding the recognized chain and authorized wallet. The operator console is loopback-only and exists to produce the approved demonstration records.

The frontend uses React 19.3.1, Vite 8.4.0, genlayer-js 2.2.0, and official Transaction Kit 0.1.0-rc.3. Wallet discovery and per-request reauthorization reuse the technical pattern from AtlasPact. The layout, mark, and capital visualization are specific to Sluvara.

Contract execution pins GenVM v0.4.0 with the concrete Py-GenLayer runner hash. The local SDK and lint target is the GenVM manager bundle `v0.6.0-rc14`. Python 3.12, genlayer-py 0.19.2, genlayer-test 0.30.2, linter 0.11.1rc2, and CLI 0.40.3 are recorded separately.
