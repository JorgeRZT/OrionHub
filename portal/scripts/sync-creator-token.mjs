// Copies the compiled CreatorToken (ABI + creation bytecode) into the portal, so the website can deploy it from the
// user's wallet without a backend. Run after `forge build` whenever contracts/src/CreatorToken.sol changes.
// A test checks that the committed copy equals the compiled one.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const artifact = JSON.parse(readFileSync(resolve(root, "../contracts/out/CreatorToken.sol/CreatorToken.json"), "utf8"));
const out = { abi: artifact.abi, bytecode: artifact.bytecode.object };
writeFileSync(resolve(root, "src/lib/creator/creatorTokenArtifact.json"), JSON.stringify(out) + "\n");
console.log(`CreatorToken: ${(out.bytecode.length - 2) / 2} bytes of creation code`);
