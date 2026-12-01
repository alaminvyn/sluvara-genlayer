# Deployment

The public repository is [alaminvyn/sluvara-genlayer](https://github.com/alaminvyn/sluvara-genlayer). The verified V3 source is revision `1cb25c2e80e40778efd41fcb8748b67890f38db3` with SHA-256 `db7590ba70c67650265bab59b29e342838fe65e1d8ed49236c2b96b07c468de4`. The deployed contract uses historical packet revision `e6849a78530eee9c7056812c4ccdc7b2a58e468c`.

Hosted Studionet 61999 is the demonstration environment. The production web release requires the corresponding verified execution archive and wallet-free desktop and mobile checks. Only public historical sources, addresses, and execution records belong in the deployment.

The approved facility at [0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68](https://explorer-studio.genlayer.com/address/0x33238DFd8c352FefcE16574dE96Fa61fa7CC0c68) passed the independent execution gate. [Receipt evidence](VERIFICATION.md)

## Production release

- Website [sluvara.vercel.app](https://sluvara.vercel.app/)
- Frontend Git revision [`7b77b5fb8108bea1b21a070743037ccdb9eb3f3e`](https://github.com/alaminvyn/sluvara-genlayer/tree/7b77b5fb8108bea1b21a070743037ccdb9eb3f3e)
- Vercel project `alaminvyn/sluvara` on the Hobby plan. Deployment `dpl_Ecj3ytK1PVNHeJH2kMfnwyu1n7eo` was built from a Git archive through Vercel Drop.
- ZIP SHA-256 `af50b4b989befb897319434f47d03d4da26f45d411b4ee200c921292f838419b`.

The GitHub repository and Vercel deployment are published separately. A GitHub push does not redeploy the Vercel project. Submit the reviewed Git archive for each production update.

The five anonymous routes, entry bundles, and the verified evidence files matched the local release bytes. The production browser checks covered the live mobile ledger and the archive when Studio was blocked. [Production verification](../evidence/production-v3/vercel-production-verification.json) · [Desktop capture](../artifacts/production-desktop.png) · [Mobile capture](../artifacts/production-mobile.png)

The site builds with Node 24, pnpm 11.25.0, and the lockfile. Vercel serves the `dist` output and rewrites application routes while preserving the static evidence and brand paths in `vercel.json`.

For a manual deployment, publish the verified frontend commit, then create a source ZIP for that exact revision.

```sh
git archive --format=zip --output=sluvara-vercel.zip <frontend-commit>
```

Use Vercel Hobby and check direct anonymous routes, receipt downloads, mobile layout, and archive fallback against the deployed site. Record the live URL, production frontend commit, and separate deployed contract revision together in the submission package.
