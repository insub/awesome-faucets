# Contributing to Awesome Faucets

Contributions are welcome! To keep this directory genuinely useful for developers:

1. **Edit `faucets.json` only** (do not hand-edit the generated tables in `README.md`).
2. **Use clean canonical URLs**: No `utm_*` tracking parameters or URL shorteners.
3. **Be accurate about gates**: Clearly state `requiresLogin`, `requiresMainnetBalance`, `mainnetBalanceDetail`, and `pricing` (`free`, `freemium`, or `paid`).
4. **Disclose affiliation**: If you operate the faucet you are adding, mention it in your PR description or the entry's `notes`.
5. **Re-render locally** before opening a PR:
   ```bash
   node scripts/check-and-render.mjs --render-only
   ```
