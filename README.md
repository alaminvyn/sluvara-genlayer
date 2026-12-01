# Sluvara

**Capital returns with consensus.**

Sluvara is a GenLayer recovery facility for earmarked capital. Independent validators evaluate time-bounded evidence; a deterministic contract applies a cumulative spending ceiling and commits native simulated GEN only to authorized recipients.

The demonstration replays the 2026 Kelp rsETH incident and the Aave V3 Ethereum Core WETH recovery. Sluvara's 0%, 25%, and 100% caps are hypothetical project policy. Aave and Kelp provide historical evidence.

**Demonstration verified.** The corrected facility funded 100 units, delivered 30 through two separate credited SENDs, rejected an over-cap request, and ended with zero available capacity after the guardian downgrade and conflicting-evidence review.

[Open Sluvara](https://sluvara.vercel.app/) · [Wallet-free verification](https://sluvara.vercel.app/verify)

- [Contract](contracts/sluvara.py)
- [Wallet-free reviewer guide](docs/REVIEWER_GUIDE.md)
- [Recovery policy](docs/POLICY.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Security boundaries](docs/SECURITY.md)
- [Historical evidence and reproduction](docs/HISTORICAL_EVIDENCE.md)
- [Custody gate audit](evidence/custody_audit.json)
- [Settlement reconciliation methodology](docs/SETTLEMENT.md)
- [Verified execution and May consensus diagnosis](docs/VERIFICATION.md)
- [First-facility consensus diagnosis](docs/CONSENSUS_DIAGNOSTIC.md)
- [Deployment procedure](docs/DEPLOYMENT.md)
- [Independent quality gate](docs/QUALITY_GATE.md)
- [Submission materials](submission-assets/FINAL_SUBMISSION.md)

## Local checks

Use Node 24, pnpm 11.25.0, and Python 3.12. Install the pinned JavaScript and Python dependencies in an isolated environment.

```sh
pnpm install --frozen-lockfile
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.lock
GENVM_VERSION=v0.6.0-rc14 .venv/bin/genvm-lint check contracts/sluvara.py
GENVM_VERSION=v0.6.0-rc14 .venv/bin/python -m pytest tests/direct test_custody_gate.py
pnpm test
pnpm build
pnpm preview --host 127.0.0.1 --port 4185
```

With the preview running, use `pnpm exec playwright test`. Browser tests use Playwright Chromium or `SLUVARA_CHROMIUM` from the environment. Direct tests script the model and finality responses; the live verification archive records real simulator execution.

Hosted Studionet is a resettable environment with real model calls, simulated consensus, and simulated GEN. Public-testnet verification and Studio-only submission eligibility remain open.
