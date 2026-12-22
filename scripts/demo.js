// End-to-end testnet proof: create + Friendbot-fund fan/creator/platform/
// collaborator accounts, send one split tip, verify balances, and write
// proof.json (public keys + tx hash only — no secrets).
import { writeFile } from "node:fs/promises";
import {
  EXPLORER_ACCOUNT,
  fundWithFriendbot,
  getXlmBalance,
  newTestAccount,
  sendSplitTip,
} from "../src/stellar.js";

const fan = newTestAccount();
const creator = newTestAccount();
const platform = newTestAccount();
const collaborator = newTestAccount();

console.log("Funding testnet accounts via Friendbot…");
await Promise.all(
  [fan, creator, platform, collaborator].map((a) => fundWithFriendbot(a.publicKey)),
);

const before = {
  creator: await getXlmBalance(creator.publicKey),
  platform: await getXlmBalance(platform.publicKey),
  collaborator: await getXlmBalance(collaborator.publicKey),
};

console.log("Sending 10 XLM tip, split 80% creator / 10% platform / 10% collaborator…");
const receipt = await sendSplitTip({
  sourceSecret: fan.secret,
  amountXlm: "10",
  recipients: [
    { label: "Creator", address: creator.publicKey, bps: 8000 },
    { label: "Platform", address: platform.publicKey, bps: 1000 },
    { label: "Collaborator", address: collaborator.publicKey, bps: 1000 },
  ],
});

const after = {
  creator: await getXlmBalance(creator.publicKey),
  platform: await getXlmBalance(platform.publicKey),
  collaborator: await getXlmBalance(collaborator.publicKey),
};

const proof = {
  network: "Stellar testnet",
  generatedAt: new Date().toISOString(),
  accounts: {
    fan: fan.publicKey,
    creator: creator.publicKey,
    platform: platform.publicKey,
    collaborator: collaborator.publicKey,
  },
  accountExplorerUrls: Object.fromEntries(
    Object.entries({ fan, creator, platform, collaborator }).map(([k, v]) => [
      k,
      EXPLORER_ACCOUNT(v.publicKey),
    ]),
  ),
  tip: receipt,
  balancesBefore: before,
  balancesAfter: after,
};

await writeFile(new URL("../proof.json", import.meta.url), JSON.stringify(proof, null, 2));
console.log(JSON.stringify(proof, null, 2));
console.log(`\nReceipt: ${receipt.explorerUrl}`);
