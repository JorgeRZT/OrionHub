import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Interface } from "ethers";
import { describe, expect, it } from "vitest";
import { ERC20_ABI, LOCKER_ABI, PRESALE_ABI } from "../lib/abi";
import { SPREAD_ABI } from "../lib/spread";

/**
 * Guards against drift between the portal ABIs and the compiled contracts.
 * Requires `forge build` in ../contracts (skipped otherwise).
 */
function artifact(name: string): unknown[] | undefined {
  const path = resolve(__dirname, `../../../contracts/out/${name}.sol/${name}.json`);
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")).abi as unknown[]) : undefined;
}

function signatures(abi: unknown[]): Set<string> {
  const iface = new Interface(abi as never);
  const out = new Set<string>();
  iface.forEachFunction((f) => out.add(`function ${f.format("sighash")}|${f.stateMutability}`));
  iface.forEachError((e) => out.add(`error ${e.format("sighash")}`));
  return out;
}

function portalSignatures(abi: readonly string[]): Set<string> {
  const iface = new Interface(abi as unknown as string[]);
  const out = new Set<string>();
  iface.forEachFunction((f) => out.add(`function ${f.format("sighash")}|${f.stateMutability}`));
  iface.forEachError((e) => out.add(`error ${e.format("sighash")}`));
  return out;
}

describe("portal ABIs match the compiled contracts", () => {
  const presale = artifact("OrionPresale");
  it.skipIf(!presale)("OrionPresale", () => {
    const compiled = signatures(presale!);
    for (const sig of portalSignatures(PRESALE_ABI)) expect(compiled.has(sig), sig).toBe(true);
  });

  const locker = artifact("GenesisLocker");
  it.skipIf(!locker)("GenesisLocker", () => {
    const compiled = signatures(locker!);
    for (const sig of portalSignatures(LOCKER_ABI)) expect(compiled.has(sig), sig).toBe(true);
  });

  const token = artifact("OrionToken");
  it.skipIf(!token)("OrionToken ERC-20 subset", () => {
    const compiled = signatures(token!);
    for (const sig of portalSignatures(ERC20_ABI)) expect(compiled.has(sig), sig).toBe(true);
  });

  const sourcePath = resolve(__dirname, "../../../contracts/src/OrionPresale.sol");
  it.skipIf(!presale || !existsSync(sourcePath))("every custom error declared by the presale is known to the portal", () => {
    const declared = [...readFileSync(sourcePath, "utf8").matchAll(/^\s*error\s+(\w+)\(/gm)].map((m) => m[1]);
    expect(declared.length).toBeGreaterThan(5);
    const known = [...portalSignatures(PRESALE_ABI)].filter((s) => s.startsWith("error "));
    for (const name of declared) {
      expect(known.some((s) => s.startsWith(`error ${name}(`)), `missing in portal ABI: ${name}`).toBe(true);
    }
  });

  const spread = artifact("OrionSpread");
  it.skipIf(!spread)("OrionSpread: functions, errors and the event match the compiled contract", () => {
    const compiled = signatures(spread!);
    for (const sig of portalSignatures(SPREAD_ABI)) expect(compiled.has(sig), sig).toBe(true);
    const c = new Interface(spread as never);
    const p = new Interface(SPREAD_ABI as unknown as string[]);
    expect(p.getEvent("Spread")!.topicHash).toBe(c.getEvent("Spread")!.topicHash);
  });

  it.skipIf(!spread)("the portal knows every custom error the spread contract declares", () => {
    const source = resolve(__dirname, "../../../contracts/src/OrionSpread.sol");
    const declared = [...readFileSync(source, "utf8").matchAll(/^\s*error\s+(\w+)\(/gm)].map((m) => m[1]);
    expect(declared.length).toBeGreaterThanOrEqual(7);
    const known = [...portalSignatures(SPREAD_ABI)].filter((x) => x.startsWith("error "));
    for (const name of declared) expect(known.some((k) => k.startsWith(`error ${name}(`)), name).toBe(true);
  });
});
