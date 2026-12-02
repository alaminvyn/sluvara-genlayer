# Deployment

The public repository is [alaminvyn/sluvara-genlayer](https://github.com/alaminvyn/sluvara-genlayer). The verified V3 source is revision `1cb25c2e80e40778efd41fcb8748b67890f38db3` with SHA-256 `db7590ba70c67650265bab59b29e342838fe65e1d8ed49236c2b96b07c468de4`. The deployed contract uses historical packet revision `e6849a78530eee9c7056812c4ccdc7b2a58e468c`.

Hosted Studionet 61999 is the demonstration environment. The production web release requires the corresponding verified execution archive and wallet-free desktop and mobile checks. Only public historical sources, addresses, and execution records belong in the deployment.

The approved facility at [0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68](https://explorer-studio.genlayer.com/address/0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68) passed the independent execution gate. [Receipt evidence](VERIFICATION.md)

## Production release

- Website [sluvara.vercel.app](https://sluvara.vercel.app/)
- Frontend Git revision [`3ec74aca29d5d8064fdeca5e0f2b1fbafd38d809`](https://github.com/alaminvyn/sluvara-genlayer/tree/3ec74aca29d5d8064fdeca5e0f2b1fbafd38d809)
- Vercel project `alaminvyn/sluvara` on the Hobby plan. Production deployment `dpl_ChYCRKEuifzxF347ddqdsLRen6JM` was built from a Git archive through Vercel Drop. [Deployment record](https://vercel.com/alaminvyn/sluvara/ChYCRKEuifzxF347ddqdsLRen6JM)
- ZIP SHA-256 `d7d21533f7aecfd795033c70f1e1deb7b79fd902f0b887408925a1f49d7a944a`.

The GitHub repository and Vercel deployment are published separately. A GitHub push does not redeploy the Vercel project. Submit the reviewed Git archive for each production update.

The branding release was checked locally and in production at 1440px and 390px. The logo, favicon, transparent PNG, and social card matched the release bytes. The favicon was checked at 16px, 24px, 32px, and 38px.

For the preceding UI release `53b011d`, the five anonymous routes, both entry bundles, and the receipt archive matched the local release bytes. Production browser checks at 1440px and 390px verified navigation, layout, and the wallet-free archive, including an expanded delivery receipt. Local checks also covered 1920px, 768px, and 320px. Its archive SHA-256 was `b9e985c328c84681d079308f2262843b1caeaa052692e05309e7f0999cf7baf6`. [UI release deployment](https://vercel.com/alaminvyn/sluvara/Fge5W2AcJKNuv8YPhDsYX532gyQ6)

Initial release verification for `7b77b5fb8108bea1b21a070743037ccdb9eb3f3e` includes a live mobile ledger check and an archive check with Studio blocked. Vercel deployment `dpl_Ecj3ytK1PVNHeJH2kMfnwyu1n7eo` used ZIP SHA-256 `af50b4b989befb897319434f47d03d4da26f45d411b4ee200c921292f838419b`. [Initial verification](../evidence/production-v3/vercel-production-verification.json) · [Desktop capture](../artifacts/production-desktop.png) · [Mobile capture](../artifacts/production-mobile.png)

The site builds with Node 24, pnpm 11.25.0, and the lockfile. Vercel serves the `dist` output and rewrites application routes while preserving the static evidence and brand paths in `vercel.json`.

For a manual deployment, publish the verified frontend commit, then create a source ZIP for that exact revision.

```sh
git archive --format=zip --output=sluvara-vercel.zip <frontend-commit>
```

Use Vercel Hobby and check direct anonymous routes, receipt downloads, mobile layout, and archive fallback against the deployed site. Record the live URL, production frontend commit, and separate deployed contract revision together in the submission package.
