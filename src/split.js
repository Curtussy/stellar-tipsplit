// Split math in integer stroops (1 XLM = 10,000,000 stroops).
// Percentages are basis points (10000 = 100%). Rounding remainder goes to
// the first recipient (the creator) so the parts always sum to the total.

export const STROOPS_PER_XLM = 10_000_000n;

export function xlmToStroops(xlm) {
  const s = String(xlm).trim();
  if (!/^\d+(\.\d{1,7})?$/.test(s)) throw new Error(`Invalid XLM amount: ${xlm}`);
  const [whole, frac = ""] = s.split(".");
  return BigInt(whole) * STROOPS_PER_XLM + BigInt(frac.padEnd(7, "0"));
}

export function stroopsToXlm(stroops) {
  const v = BigInt(stroops);
  const whole = v / STROOPS_PER_XLM;
  const frac = (v % STROOPS_PER_XLM).toString().padStart(7, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : `${whole}`;
}

/**
 * @param {bigint} totalStroops
 * @param {{label:string,address:string,bps:number}[]} recipients
 * @returns {{label:string,address:string,bps:number,stroops:bigint,xlm:string}[]}
 */
export function computeSplit(totalStroops, recipients) {
  if (totalStroops <= 0n) throw new Error("Tip amount must be greater than zero");
  if (!Array.isArray(recipients) || recipients.length === 0)
    throw new Error("At least one recipient is required");
  const totalBps = recipients.reduce((a, r) => a + r.bps, 0);
  if (totalBps !== 10_000)
    throw new Error(`Split percentages must add up to 100% (got ${totalBps / 100}%)`);
  for (const r of recipients) {
    if (!Number.isInteger(r.bps) || r.bps < 0 || r.bps > 10_000)
      throw new Error(`Invalid percentage for ${r.label}`);
    if (!/^G[A-Z2-7]{55}$/.test(r.address))
      throw new Error(`Invalid Stellar address for ${r.label}: ${r.address}`);
  }
  const parts = recipients.map((r) => ({
    ...r,
    stroops: (totalStroops * BigInt(r.bps)) / 10_000n,
  }));
  const allocated = parts.reduce((a, p) => a + p.stroops, 0n);
  parts[0].stroops += totalStroops - allocated; // remainder -> creator
  return parts
    .filter((p) => p.stroops > 0n)
    .map((p) => ({ ...p, xlm: stroopsToXlm(p.stroops) }));
}
