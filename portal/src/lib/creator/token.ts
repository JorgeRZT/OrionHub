import { AbiCoder, concat, getCreate2Address, hexlify, keccak256, randomBytes, Contract, type ContractTransactionResponse, type Signer } from "ethers";
import artifact from "./creatorTokenArtifact.json";
import { ERC20_ABI } from "./abis";
import { CREATE2_PROXY, MAX_DECIMALS, MAX_NAME_LENGTH, MAX_SUPPLY_TOKENS, MAX_SYMBOL_LENGTH } from "./constants";

export interface TokenInput {
  name: string;
  symbol: string;
  /** Whole tokens, digits only. */
  supply: string;
  /** Decimals, 0 to 18. */
  decimals: string;
}

export interface TokenParams {
  name: string;
  symbol: string;
  supplyTokens: bigint;
  decimals: number;
}

export const DEFAULT_SUPPLY = "469000000000";
export const DEFAULT_DECIMALS = "12";

export type TokenErrors = Partial<Record<keyof TokenInput, string>>;

const PRINTABLE_ASCII = /^[\x20-\x7E]+$/;
const SYMBOL = /^[\x21-\x7E]+$/; // printable ASCII without spaces

/** Validates the form. Only plain ASCII is accepted, so a name cannot hide look-alike or invisible characters. */
export function validateToken(input: TokenInput): { ok: true; value: TokenParams } | { ok: false; errors: TokenErrors } {
  const errors: TokenErrors = {};
  const name = input.name.trim();
  const symbol = input.symbol.trim();
  const supply = input.supply.trim().replace(/[,_ ]/g, "");

  if (!name) errors.name = "Enter a name.";
  else if (name.length > MAX_NAME_LENGTH) errors.name = `At most ${MAX_NAME_LENGTH} characters.`;
  else if (!PRINTABLE_ASCII.test(name)) errors.name = "Use plain letters, numbers and common symbols only (no emoji, accents or invisible characters).";

  if (!symbol) errors.symbol = "Enter a symbol.";
  else if (symbol.length > MAX_SYMBOL_LENGTH) errors.symbol = `At most ${MAX_SYMBOL_LENGTH} characters.`;
  else if (!SYMBOL.test(symbol)) errors.symbol = "Use plain characters without spaces.";

  let supplyTokens = 0n;
  if (!supply) errors.supply = "Enter the total supply.";
  else if (!/^\d+$/.test(supply)) errors.supply = "Whole tokens only, digits only.";
  else {
    supplyTokens = BigInt(supply);
    if (supplyTokens < 1n) errors.supply = "The supply must be at least 1.";
    else if (supplyTokens > MAX_SUPPLY_TOKENS) errors.supply = "The supply cannot exceed 1,000,000,000,000,000 (1e15).";
  }

  const decimalsText = input.decimals.trim();
  let decimals = 0;
  if (!/^\d{1,2}$/.test(decimalsText) || Number(decimalsText) > MAX_DECIMALS) errors.decimals = `Whole number from 0 to ${MAX_DECIMALS}.`;
  else decimals = Number(decimalsText);

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { name, symbol, supplyTokens, decimals } };
}

/** Creation code of CreatorToken followed by its ABI-encoded constructor arguments. */
export function buildInitCode(params: TokenParams, recipient: string): string {
  const args = AbiCoder.defaultAbiCoder().encode(["string", "string", "uint256", "uint8", "address"], [params.name, params.symbol, params.supplyTokens, params.decimals, recipient]);
  return concat([artifact.bytecode, args]);
}

export function newSalt(): string {
  return hexlify(randomBytes(32));
}

/** Address the token will have if `initCode` is deployed through the CREATE2 proxy with `salt`. */
export function predictTokenAddress(initCode: string, salt: string): string {
  return getCreate2Address(CREATE2_PROXY, salt, keccak256(initCode));
}

export interface Deployment {
  address: string;
  salt: string;
  tx: ContractTransactionResponse;
}

/**
 * Deploys the token from the user's wallet through the deterministic CREATE2 proxy with a random salt, so the
 * address cannot be known (and therefore cannot be front-run with a pre-created pool) before the transaction is sent.
 * The whole supply goes to `recipient`, which is the connected account.
 */
export async function deployToken(signer: Signer, params: TokenParams, salt: string = newSalt()): Promise<Deployment> {
  const recipient = await signer.getAddress();
  const initCode = buildInitCode(params, recipient);
  const address = predictTokenAddress(initCode, salt);
  const tx = (await signer.sendTransaction({ to: CREATE2_PROXY, data: concat([salt, initCode]) })) as ContractTransactionResponse;
  return { address, salt, tx };
}

/** Confirms the deployed token is what the form asked for. Throws a readable error if anything differs. */
export async function verifyDeployedToken(signer: Signer, address: string, params: TokenParams): Promise<void> {
  const provider = signer.provider;
  if (!provider) throw new Error("No provider");
  if ((await provider.getCode(address)) === "0x") throw new Error("The token was not deployed at the expected address.");
  const c = new Contract(address, ERC20_ABI, provider);
  const [name, symbol, decimals, supply, balance] = await Promise.all([c.name(), c.symbol(), c.decimals(), c.totalSupply(), c.balanceOf(await signer.getAddress())]);
  const expected = params.supplyTokens * 10n ** BigInt(params.decimals);
  if (name !== params.name || symbol !== params.symbol || Number(decimals) !== params.decimals || supply !== expected || balance !== expected) {
    throw new Error("The deployed token does not match the form. Do not use it.");
  }
}
