import { Contract, type ContractRunner, type ContractTransactionResponse, type Provider, type Signer } from "ethers";
import { ERC20_ABI, PRESALE_ABI } from "./abi";
import { PresaleState, toPresaleState } from "./state";

export interface UserPosition {
  address: string;
  contribution: bigint;
  claimed: boolean;
  claimable: bigint;
  usdcBalance: bigint;
  allowance: bigint;
}

export interface PresaleSnapshot {
  presale: string;
  usdc: string;
  orion: string;
  locker: string;
  treasury: string;
  state: PresaleState;
  startTime: number;
  endTime: number;
  finalizationDeadline: number;
  softCap: bigint;
  hardCap: bigint;
  minContribution: bigint;
  maxContribution: bigint;
  priceUsdcPerOrion: bigint;
  liquidityBps: number;
  raised: bigint;
  finalized: boolean;
  genesisTokenId: bigint;
  genesisPool: string;
  user?: UserPosition;
  /** Live `totalSupply()` of the ORION token, when it could be read. */
  orionSupply?: bigint;
  /** Block timestamp used for countdowns, in seconds. */
  chainTime: number;
}

export function presaleContract(address: string, runner: ContractRunner): Contract {
  return new Contract(address, PRESALE_ABI as unknown as string[], runner);
}

export function erc20Contract(address: string, runner: ContractRunner): Contract {
  return new Contract(address, ERC20_ABI as unknown as string[], runner);
}

/** Reads the full presale state in one round of parallel calls. */
export async function loadSnapshot(
  provider: Provider,
  presaleAddress: string,
  account?: string,
): Promise<PresaleSnapshot> {
  const presale = presaleContract(presaleAddress, provider);

  const [
    state, startTime, endTime, finalizationDeadline, softCap, hardCap, minContribution, maxContribution,
    priceUsdcPerOrion, liquidityBps, raised, finalized, genesisTokenId, genesisPool,
    usdc, orion, locker, treasury, block,
  ] = await Promise.all([
    presale.state(), presale.startTime(), presale.endTime(), presale.finalizationDeadline(),
    presale.softCap(), presale.hardCap(), presale.minContribution(), presale.maxContribution(),
    presale.priceUsdcPerOrion(), presale.liquidityBps(), presale.raised(), presale.finalized(),
    presale.genesisTokenId(), presale.genesisPool(),
    presale.usdc(), presale.orion(), presale.locker(), presale.treasury(),
    provider.getBlock("latest"),
  ]);

  let orionSupply: bigint | undefined;
  try {
    orionSupply = (await erc20Contract(orion, provider).totalSupply()) as bigint;
  } catch {
    orionSupply = undefined; // the token is optional context: never block the page for it
  }

  let user: UserPosition | undefined;
  if (account) {
    const usdcToken = erc20Contract(usdc, provider);
    const [contribution, claimed, claimable, usdcBalance, allowance] = await Promise.all([
      presale.contributions(account), presale.claimed(account), presale.claimable(account),
      usdcToken.balanceOf(account), usdcToken.allowance(account, presaleAddress),
    ]);
    user = { address: account, contribution, claimed, claimable, usdcBalance, allowance };
  }

  return {
    presale: presaleAddress, usdc, orion, locker, treasury,
    state: toPresaleState(state),
    startTime: Number(startTime), endTime: Number(endTime), finalizationDeadline: Number(finalizationDeadline),
    softCap, hardCap, minContribution, maxContribution, priceUsdcPerOrion,
    liquidityBps: Number(liquidityBps), raised, finalized, genesisTokenId, genesisPool,
    user,
    orionSupply,
    chainTime: block?.timestamp ?? Math.floor(Date.now() / 1000),
  };
}

type Tx = ContractTransactionResponse;

/** Approves exactly `amount` (never an unlimited allowance). */
export async function approveUsdc(signer: Signer, usdc: string, spender: string, amount: bigint): Promise<Tx> {
  return erc20Contract(usdc, signer).approve(spender, amount);
}

export async function contribute(signer: Signer, presale: string, amount: bigint): Promise<Tx> {
  return presaleContract(presale, signer).contribute(amount);
}

export async function withdrawContribution(signer: Signer, presale: string): Promise<Tx> {
  return presaleContract(presale, signer).withdrawContribution();
}

export async function refund(signer: Signer, presale: string): Promise<Tx> {
  return presaleContract(presale, signer).refund();
}

export async function claim(signer: Signer, presale: string): Promise<Tx> {
  return presaleContract(presale, signer).claim();
}

export async function finalizePresale(signer: Signer, presale: string): Promise<Tx> {
  return presaleContract(presale, signer).finalizePresale();
}
