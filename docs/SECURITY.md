# Security boundaries

## Authorization and solvency

Funding is exact and one-time. Only the allocator can submit evidence or commit an allocation. The guardian can lower the ceiling and freeze new spending, but reopening depends on newer accepted evidence. The allowlist and policy identity are fixed at deployment. Sources outside the immutable catalog cannot be submitted.

The contract checks the current generation and independently reads its finalized funding and policy checkpoint. Serialization and cumulative commitments protect the cap from requests prepared at the same available balance. Each request ID is consumed once. The contract uses no model-derived recipient, amount, permission, or action.

Pending, failed, or uncertain payments remain charged. Timeouts never restore capacity. A restriction affects future requests. An already scheduled payment can settle, and previously credited funds remain with the recipient. This fixture has no pooled funds, user withdrawals, or administrative sweep.

## Semantic and receipt risks

The evidence packets are bounded, content-addressed, dated, and scope-checked. JSON with multiple objects, duplicate keys, or an invalid envelope is rejected. Models treat the documents as data and answer contract-assigned questions. Validators independently assess the decisive claims and confirm the exact evidence items or pairs. Even accepted consensus can misinterpret a document. The fixture covers a historical replay within its pinned scope.

The financial capture uses direct RPC balance reads before and after, and stores intervening history. A parent can finalize with an unsuccessful execution or a provisional leader result that never changed state. The stored decision and separately credited SEND are mandatory in the verification path. Studio's balance endpoint returns observations of its current simulator state, so the dated before snapshots are preserved rather than reconstructed retrospectively.

All demonstration assets are simulated. Studio may reset. Public-testnet execution, production financial safety, and Studio-only submission eligibility are unverified.
