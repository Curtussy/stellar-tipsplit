import {
  Asset,
  Horizon,
  Keypair,
  Memo,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import { computeSplit, xlmToStroops } from "./split.js";

// Testnet only. This module deliberately has no mainnet code path.
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const EXPLORER_TX = (hash) =>
  `https://stellar.expert/explorer/testnet/tx/${hash}`;
export const EXPLORER_ACCOUNT = (addr) =>
  `https://stellar.expert/explorer/testnet/account/${addr}`;

const server = new Horizon.Server(HORIZON_URL);

export function newTestAccount() {
  const kp = Keypair.random();
  return { publicKey: kp.publicKey(), secret: kp.secret() };
}

export async function fundWithFriendbot(publicKey) {
  const res = await fetch(`${FRIENDBOT_URL}/?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) throw new Error(`Friendbot funding failed (${res.status}) for ${publicKey}`);
  return res.json();
}

export async function getXlmBalance(publicKey) {
  const account = await server.loadAccount(publicKey);
  const native = account.balances.find((b) => b.asset_type === "native");
  return native ? native.balance : "0";
}

/** Build (but do not submit) a single transaction with one payment op per recipient. */
export async function buildSplitTransaction({ sourceSecret, amountXlm, recipients, memo = "TipSplit" }) {
  const source = Keypair.fromSecret(sourceSecret);
  const account = await server.loadAccount(source.publicKey());
  const parts = computeSplit(xlmToStroops(amountXlm), recipients);
  const builder = new TransactionBuilder(account, {
    fee: String(100 * parts.length),
    networkPassphrase: Networks.TESTNET,
  });
  for (const part of parts) {
    builder.addOperation(
      Operation.payment({
        destination: part.address,
        asset: Asset.native(),
        amount: part.xlm,
      }),
    );
  }
  const tx = builder.addMemo(Memo.text(memo.slice(0, 28))).setTimeout(120).build();
  tx.sign(source);
  return { tx, parts };
}

export async function sendSplitTip(args) {
  const { tx, parts } = await buildSplitTransaction(args);
  const result = await server.submitTransaction(tx);
  return {
    hash: result.hash,
    ledger: result.ledger,
    explorerUrl: EXPLORER_TX(result.hash),
    totalXlm: String(args.amountXlm),
    parts: parts.map(({ label, address, bps, xlm }) => ({ label, address, bps, xlm })),
  };
}
