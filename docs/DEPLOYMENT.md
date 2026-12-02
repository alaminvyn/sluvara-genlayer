# Deployment

The public repository is [alaminvyn/sluvara-genlayer](https://github.com/alaminvyn/sluvara-genlayer). The verified V3 source is revision `1cb25c2e80e40778efd41fcb8748b67890f38db3` with SHA-256 `db7590ba70c67650265bab59b29e342838fe65e1d8ed49236c2b96b07c468de4`. The deployed contract uses historical packet revision `e6849a78530eee9c7056812c4ccdc7b2a58e468c`.

Hosted Studionet 61999 is the demonstration environment. The production web release requires the corresponding verified execution archive and wallet-free desktop and mobile checks. Only public historical sources, addresses, and execution records belong in the deployment.

The approved facility at [0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68](https://explorer-studio.genlayer.com/address/0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68) passed the independent execution gate. [Receipt evidence](VERIFICATION.md)

## Production release

- Website [sluvara.vercel.app](https://sluvara.vercel.app/)
- Frontend Git revision [`53b011d08056fa249518503f6e72599051257305`](https://github.com/alaminvyn/sluvara-genlayer/tree/53b011d08056fa249518503f6e72599051257305)
- Vercel project `alaminvyn/sluvara` on the Hobby plan. Production deployment `dpl_Fge5W2AcJKNuv8YPhDsYX532gyQ6` was built from a Git archive through Vercel Drop. [Deployment record](https://vercel.com/alaminvyn/sluvara/Fge5W2AcJKNuv8YPhDsYX532gyQ6)
- ZIP SHA-256 `b9e985c328c84681d079308f2262843b1caeaa052692e05309e7f0999cf7baf6`.

The GitHub repository and Vercel deployment are published separately. A GitHub push does not redeploy the Vercel project. Submit the reviewed Git archive for each production update.

The five anonymous routes, both entry bundles, and the receipt archive matched the local release bytes. Production browser checks at 1440px and 390px verified navigation, layout, and the wallet-free archive, including an expanded delivery receipt. The local checks also covered 1920px, 768px, and 320px.

Initial release verification for `7b77b5fb8108bea1b21a070743037ccdb9eb3f3e` includes a live mobile ledger check and an archive check with Studio blocked. Vercel deployment `dpl_Ecj3ytK1PVNHeJH2kMfnwyu1n7eo` used ZIP SHA-256 `af50b4b989befb897319434f47d03d4da26f45d411b4ee200c921292f838419b`. [Initial verification](../evidence/production-v3/vercel-production-verification.json) · [Desktop capture](../artifacts/production-desktop.png) · [Mobile capture](../artifacts/production-mobile.png)

The site builds with Node 24, pnpm 11.25.0, and the lockfile. Vercel serves the `dist` output and rewrites application routes while preserving the static evidence and brand paths in `vercel.json`.

For a manual deployment, publish the verified frontend commit, then create a source ZIP for that exact revision.

```sh
git archive --format=zip --output=sluvara-vercel.zip <frontend-commit>
```

Use Vercel Hobby and check direct anonymous routes, receipt downloads, mobile layout, and archive fallback against the deployed site. Record the live URL, production frontend commit, and separate deployed contract revision together in the submission package.
