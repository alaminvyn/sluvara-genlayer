# Deployment

The public repository is [alaminvyn/sluvara-genlayer](https://github.com/alaminvyn/sluvara-genlayer). The corrected facility code and historical packets use the immutable Git revision `e6849a78530eee9c7056812c4ccdc7b2a58e468c`. The SHA-256 of the contract source at that revision is `788ba84c40089f7f53984949d68ce25264010aef482f27a6981ff3d265951530`.

Hosted Studionet 61999 is the demonstration environment. The production web release requires the corresponding verified execution archive and wallet-free desktop and mobile checks. Only public historical sources, addresses, and execution records belong in the deployment.

The corrected facility deployed on Hosted Studionet at [0xd858d3f26A6dbBd2Da90Be57222a7494D93FE642](https://explorer-studio.genlayer.com/address/0xd858d3f26A6dbBd2Da90Be57222a7494D93FE642). It remains LOCKED after undetermined consensus on May 14. Vercel publication is pending the complete execution gate. See [the receipt evidence](VERIFICATION.md).

The site builds with Node 24, pnpm 11.25.0, and the lockfile. Vercel serves the `dist` output and rewrites application routes while preserving the static evidence and brand paths in `vercel.json`.

For a manual deployment, publish the verified frontend commit, then create a source ZIP for that exact revision.

```sh
git archive --format=zip --output=sluvara-vercel.zip <frontend-commit>
```

Use Vercel Hobby and check direct anonymous routes, receipt downloads, mobile layout, and archive fallback against the deployed site. Record the live URL, production frontend commit, and separate deployed contract revision together in the submission package.
