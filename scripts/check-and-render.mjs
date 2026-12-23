#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataPath = path.join(rootDir, "faucets.json");
const readmePath = path.join(rootDir, "README.md");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const skipCheck = process.argv.includes("--render-only");
const today = new Date().toISOString().slice(0, 10);

async function probeUrl(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; awesome-faucets-healthcheck/1.0; +https://github.com/insub/awesome-faucets)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });
    // 2xx/3xx or 401/403 (WAF/Cloudflare bot challenge on live sites) mean the endpoint is reachable.
    if (res.status < 400 || res.status === 401 || res.status === 403 || res.status === 429) {
      return { status: "up", code: res.status };
    }
    return { status: "degraded", code: res.status };
  } catch {
    return { status: "down", code: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

if (!skipCheck) {
  const results = await Promise.all(
    data.faucets.map(async (faucet) => ({
      id: faucet.id,
      url: faucet.url,
      ...(await probeUrl(faucet.url)),
    })),
  );
  const byId = new Map(results.map((r) => [r.id, r]));
  for (const faucet of data.faucets) {
    const res = byId.get(faucet.id);
    faucet.status = res.status;
    faucet.lastChecked = today;
    console.log(`[${res.status.toUpperCase()} ${res.code}] ${faucet.id} -> ${faucet.url}`);
  }
  data.updatedAt = today;
  fs.writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

const statusBadge = {
  up: "🟢 Up",
  degraded: "🟡 Check",
  down: "🔴 Down",
};

const pricingLabel = {
  free: "Free",
  freemium: "Free + Paid bulk",
  paid: "Paid",
};

function renderTable(faucets) {
  const header = [
    "| Faucet | Token | Amount / Cadence | Login | Mainnet Balance | Pricing | Status |",
    "| :--- | :--- | :--- | :---: | :--- | :--- | :---: |",
  ];
  const rows = faucets.map((f) => {
    const login = f.requiresLogin ? "Yes" : "**No**";
    const mainnet = f.requiresMainnetBalance ? f.mainnetBalanceDetail : "**None**";
    const link = `[${f.name}](${f.url})`;
    return `| ${link} | ${f.token} | ${f.dailyAmount} (${f.cooldown}) | ${login} | ${mainnet} | ${pricingLabel[f.pricing] ?? f.pricing} | ${statusBadge[f.status] ?? f.status} |`;
  });
  return [...header, ...rows].join("\n");
}

const chainMap = new Map(data.chains.map((c) => [c.id, c]));
const noMainnet = data.faucets.filter((f) => !f.requiresMainnetBalance && f.status === "up");
const noLogin = data.faucets.filter((f) => !f.requiresLogin && f.status === "up");
const bulkFaucets = data.faucets.filter((f) => f.supportsBulk);

const sections = [
  "# Awesome Faucets",
  "",
  "A curated, daily-verified directory of active crypto testnet faucets across Ethereum Sepolia, BNB Smart Chain Testnet, Robinhood Testnet, Base Sepolia, Arbitrum Sepolia, OP Sepolia, Polygon Amoy, Ethereum Hoodi, and Solana Devnet.",
  "",
  `- **Last automated check**: \`${data.updatedAt}\` (updated daily via GitHub Actions)`,
  "- **Interactive filter view**: [faucets.dev/directory](https://faucets.dev/directory) (filter by chain, no-login, no-mainnet-balance, and bulk support)",
  "- **Structured data**: [`faucets.json`](./faucets.json) (MIT licensed)",
  "",
  "> **Maintainer disclosure**: This list is curated by [@insub](https://github.com/insub), who also maintains [faucets.dev](https://faucets.dev/). All faucets are listed using the same objective criteria (login, mainnet balance gate, pricing, and automated uptime checks). Contributions and corrections via PR or Issue are welcome.",
  "",
  "## Quick Picks by Constraint",
  "",
  `- **Zero mainnet ETH required** (${noMainnet.length}): ${noMainnet.map((f) => `[${f.name}](${f.url})`).join(" · ")}`,
  `- **No account / social login** (${noLogin.length}): ${noLogin.map((f) => `[${f.name}](${f.url})`).join(" · ")}`,
  `- **Bulk / 32+ Hoodi validator ETH** (${bulkFaucets.length}): ${bulkFaucets.map((f) => `[${f.name}](${f.url})`).join(" · ")}`,
  "",
  "## Faucets by Network",
  "",
];

for (const chain of data.chains) {
  const list = data.faucets.filter((f) => f.chains.includes(chain.id));
  if (!list.length) continue;
  const idLabel = chain.chainId ? `Chain ID \`${chain.chainId}\` · ` : "";
  sections.push(`### ${chain.name}`);
  sections.push("");
  sections.push(`${idLabel}Native token: \`${chain.token}\` (${list.length} listed)`);
  sections.push("");
  if (chain.id === "sepolia" && list.some((f) => f.id === "faucets-dev" && f.supportsBulk)) {
    sections.push("For a workshop, divide the total ETH by the number of wallets before ordering. See [Sepolia ETH bulk pricing and per-wallet examples](https://faucets.dev/buy-sepolia-eth) on faucets.dev.");
    sections.push("");
  }
  sections.push(renderTable(list));
  sections.push("");
}

sections.push("## Contributing");
sections.push("");
sections.push(
  "Found a broken faucet, outdated cooldown, or a reliable testnet faucet that should be added? Edit [`faucets.json`](./faucets.json) and open a pull request, or use the [Add Faucet issue template](./.github/ISSUE_TEMPLATE/add-faucet.yml). See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for guidelines.",
);
sections.push("");
sections.push("## License");
sections.push("");
sections.push("MIT — see [`LICENSE`](./LICENSE). Testnet tokens have no monetary value.");
sections.push("");

fs.writeFileSync(readmePath, sections.join("\n"), "utf8");
console.log(`Rendered README.md with ${data.faucets.length} faucets across ${chainMap.size} chains.`);
