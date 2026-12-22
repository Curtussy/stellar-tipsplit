import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  EXPLORER_ACCOUNT,
  fundWithFriendbot,
  getXlmBalance,
  newTestAccount,
  sendSplitTip,
} from "./stellar.js";

const root = fileURLToPath(new URL("../public/", import.meta.url));
const port = process.env.PORT || 4173;

// Ephemeral testnet demo accounts. Secrets live only in this process's
// memory, are never persisted, logged, or sent to the browser.
let demo = null;

async function setupDemo() {
  const fan = newTestAccount();
  const creator = newTestAccount();
  const platform = newTestAccount();
  const collaborator = newTestAccount();
  await Promise.all(
    [fan, creator, platform, collaborator].map((a) => fundWithFriendbot(a.publicKey)),
  );
  demo = { fan, creator, platform, collaborator };
  return publicState();
}

async function publicState() {
  if (!demo) return { ready: false };
  const roles = ["fan", "creator", "platform", "collaborator"];
  const accounts = {};
  for (const role of roles) {
    const { publicKey } = demo[role];
    accounts[role] = {
      address: publicKey,
      balanceXlm: await getXlmBalance(publicKey),
      explorerUrl: EXPLORER_ACCOUNT(publicKey),
    };
  }
  return { ready: true, network: "Stellar testnet", accounts };
}

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (req.method === "POST" && url.pathname === "/api/setup") {
      return json(res, 200, await setupDemo());
    }
    if (req.method === "GET" && url.pathname === "/api/state") {
      return json(res, 200, await publicState());
    }
    if (req.method === "POST" && url.pathname === "/api/tip") {
      if (!demo) return json(res, 400, { error: "Click 'Create demo accounts' first" });
      const { amountXlm, creatorBps, platformBps, collaboratorBps } = await readJson(req);
      const receipt = await sendSplitTip({
        sourceSecret: demo.fan.secret,
        amountXlm,
        recipients: [
          { label: "Creator", address: demo.creator.publicKey, bps: creatorBps },
          { label: "Platform", address: demo.platform.publicKey, bps: platformBps },
          { label: "Collaborator", address: demo.collaborator.publicKey, bps: collaboratorBps },
        ],
      });
      return json(res, 200, { receipt, state: await publicState() });
    }
    const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    if (file.includes("..")) throw new Error("bad path");
    const body = await readFile(join(root, file));
    res.writeHead(200, { "content-type": MIME[extname(file)] || "text/plain" });
    res.end(body);
  } catch (err) {
    json(res, 500, { error: err.message });
  }
});

server.listen(port, () =>
  console.log(`TipSplit demo (Stellar testnet): http://localhost:${port}`),
);
