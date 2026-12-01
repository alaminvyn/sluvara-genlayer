# Historical recovery evidence

Sluvara replays the April 18, 2026 Kelp rsETH bridge incident and the subsequent recovery of bridge backing and Aave V3 Ethereum Core WETH base loan-to-value. The record covers this historical market and incident. Sluvara applies its own cumulative spending policy to a simulated facility.

## Checkpoints

| Packet | Cutoff in UTC | Contemporaneous evidence |
| --- | --- | --- |
| [April 20](../public/historical/apr20.json) | April 20, 23:59:59 | Aave’s risk notice and linked Ethereum receipt record containment. The April 20 incident report records a bridge-backing shortfall and the WETH restrictions on Ethereum Core. |
| [May 14](../public/historical/may14.json) | May 14, 23:59:59 | Kelp describes a first transfer into the adapter. The Ethereum receipt records 25,000 rsETH transferred at block 25,087,631. |
| [May 27](../public/historical/may27.json) | May 27, 12:00:00 | Kelp links the 20,373.7201235 rsETH transfer and declares operational closure. The Aave advisory identifies the market and target WETH loan-to-value. An executed payload and historical Ethereum configuration calls show the market moved from 0 to 8,050 basis points. |
| [May 27 review variant](../public/historical/may27-review.json) | May 27, 23:59:59 | This deliberately incomplete submission keeps the same later refill receipt, Aave execution and advisory. Its Kelp source is the authentic statement about the first transfer under the restart plan. The statement leaves the significance of the later receipt unresolved. |

The May 27 review variant is a test of the evidence submitted to the facility. The full May 27 packet separately preserves the actual contemporaneous closure announcement.

## Sources

- LlamaRisk published the initial containment notice and the detailed April incident report on the Aave governance forum. The first post of each topic was retrieved at its original revision. [April 18 risk notice](https://governance.aave.com/t/rseth-incident-2026-04-18/24481) · [April 20 incident report](https://governance.aave.com/t/rseth-incident-report-april-20-2026/24580)
- Kelp’s May 13 and May 25 statements were checked against their syndication text hashes. Both receipt records specify the same OFT adapter. [May 13 Kelp statement](https://x.com/KelpDAO/status/2054642938433634660) · [First refill receipt](https://etherscan.io/tx/0xd6b29a3abb883869e70c51c30f5259b0ed3e930cd6c8507377abaab00e692474) · [May 25 Kelp statement](https://x.com/KelpDAO/status/2058969965072654673) · [Later refill receipt](https://etherscan.io/tx/0x3be61d4336ea40ca2fa3aed20dc4ef672d4dfd029697a8b599661a6aff4767cb)
- The Aave advisory sets out the conditional recommendation and Ethereum Core WETH target. Governance execution and historical pool configuration reads establish the executed action. The packet timestamps this combined observation at the latest block it uses. [Aave advisory](https://governance.aave.com/t/direct-to-aip-weth-unfreeze-and-ltv-restoration-across-aave-v3-instances/24878) · [Ethereum payload execution](https://etherscan.io/tx/0xd3448cb97372f6d3ef22696638c8d3c93a9cab605b749cba81b9c0880bd46ad2)

## Reproduce the evidence

The [manifest index](../public/historical/index.json) lists each packet’s byte count, SHA-256, source revisions, and publication times. Compare the SHA-256 of an unmodified download with the recorded value. Each packet is the preserved snapshot of the evidence excerpt and context seen by validators. The provenance record separately hashes the upstream Discourse first-post HTML and X syndication text. Response-envelope hashes describe the exact retrieval and can differ on later requests when adjacent replies or engagement metrics change.

The [Ethereum observation archive](../public/historical/chain-observations.json) provides the exact relevant receipt status, logs, event indexes, block identifiers, and configuration read results. The [earlier independent audit](../evidence/restored_evidence.json) records the matching indexer result and historical pool calls. All publication and block timestamps used by a packet precede its cutoff. Later retrospective commentary is kept outside the packets.
