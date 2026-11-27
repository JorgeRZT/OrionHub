import { Interface } from "ethers";
import { PRESALE_ABI } from "./abi";
import { PresaleState, STATE_LABEL, toPresaleState } from "./state";

const EXTRA_ERRORS = [
  "error NoRecipients()",
  "error TooManyRecipients(uint256 count)",
  "error AmountTooSmall()",
  "error ZeroAddressRecipient(uint256 index)",
  "error InvalidRecipient(uint256 index)",
  "error NativeTransferFailed(uint256 index)",
  "error RefundFailed()",
  "error PlainTransfersNotAccepted()",
  "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
  "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
  "error SafeERC20FailedOperation(address token)",
  "error AddressEmptyCode(address target)",
];

const iface = new Interface([...(PRESALE_ABI as unknown as string[]), ...EXTRA_ERRORS]);

const KNOWN_MESSAGES: Record<string, string> = {
  ZeroAmount: "The amount must be greater than zero.",
  BelowMinimum: "Your total contribution would be below the minimum.",
  ExceedsWalletCap: "This would exceed the per-wallet limit.",
  NothingToWithdraw: "You have no contribution to withdraw or refund.",
  NothingToClaim: "You have nothing to claim.",
  AlreadyClaimed: "You already claimed your ORION.",
  InsufficientOrionBacking: "The presale contract is not fully backed with ORION. Please contact the team.",
  PoolPriceMismatch:
    "The liquidity pool was initialised at an unexpected price, so finalisation is blocked. If it is not resolved before the deadline, refunds open automatically.",
  ReentrancyGuardReentrantCall: "Reentrant call blocked.",
  NoRecipients: "Add at least one recipient.",
  AmountTooSmall: "The amount is too small to give every wallet something.",
  PlainTransfersNotAccepted: "Funds cannot be sent to this contract directly.",
  RefundFailed: "Your wallet could not receive the refund of the remainder.",
  ERC20InsufficientBalance: "You do not have enough of this token.",
  ERC20InsufficientAllowance: "The token allowance is too low. Approve the amount first.",
  SafeERC20FailedOperation: "The token rejected the transfer. It may block some wallets or charge unusual rules.",
  AddressEmptyCode: "That address is not a token contract on this network.",
};

function indexed(args: readonly unknown[]): number {
  return Number(args[0]) + 1;
}

function findData(error: unknown): string | undefined {
  const e = error as { data?: unknown; error?: unknown; info?: { error?: unknown } } | undefined;
  if (!e) return undefined;
  if (typeof e.data === "string" && e.data.startsWith("0x")) return e.data;
  return findData(e.error) ?? findData(e.info?.error);
}

function code(error: unknown): number | string | undefined {
  return (error as { code?: number | string } | undefined)?.code;
}

/** True when the user dismissed the wallet prompt. */
export function isUserRejection(error: unknown): boolean {
  const c = code(error);
  if (c === 4001 || c === "ACTION_REJECTED") return true;
  const nested = (error as { info?: { error?: unknown }; error?: unknown } | undefined);
  return nested ? code(nested.info?.error) === 4001 || code(nested.error) === 4001 : false;
}

/** Turns any wallet / provider / contract error into a short, human message. */
export function describeError(error: unknown): string {
  if (isUserRejection(error)) return "You rejected the request in your wallet.";

  const data = findData(error);
  if (data) {
    try {
      const parsed = iface.parseError(data);
      if (parsed) {
        if (parsed.name === "WrongState") {
          const s = toPresaleState(parsed.args[0] as bigint);
          return `This action is not available right now (presale state: ${STATE_LABEL[s]}).`;
        }
        if (parsed.name === "TooManyRecipients") return `Too many recipients for one transaction (${parsed.args[0]}).`;
        if (parsed.name === "ZeroAddressRecipient") return `Recipient number ${indexed(parsed.args)} of this batch is the zero address.`;
        if (parsed.name === "InvalidRecipient") return `Recipient number ${indexed(parsed.args)} of this batch cannot receive funds (it is the contract or the token itself).`;
        if (parsed.name === "NativeTransferFailed") return `Recipient number ${indexed(parsed.args)} of this batch rejected the payment (it may be a contract that cannot receive ETH).`;
        return KNOWN_MESSAGES[parsed.name] ?? `Transaction rejected: ${parsed.name}.`;
      }
    } catch {
      /* fall through */
    }
  }

  const c = code(error);
  if (c === "INSUFFICIENT_FUNDS") return "You do not have enough ETH to pay for network fees.";
  if (c === "NETWORK_ERROR" || c === "SERVER_ERROR") return "Network error. Check your connection and try again.";
  if (c === -32002) return "A request is already pending in your wallet. Open MetaMask to continue.";

  const message = (error as { shortMessage?: string; message?: string } | undefined)?.shortMessage
    ?? (error as { message?: string } | undefined)?.message;
  return message ? `Something went wrong: ${message}` : "Something went wrong.";
}

export { PresaleState };
