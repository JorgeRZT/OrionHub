import { Interface } from "ethers";
import { describe, expect, it } from "vitest";
import { PRESALE_ABI } from "../lib/abi";
import { SPREAD_ABI } from "../lib/spread";
import { describeError, isUserRejection } from "../lib/errors";

const iface = new Interface(PRESALE_ABI as unknown as string[]);
const encode = (name: string, args: unknown[] = []) => iface.encodeErrorResult(name, args);

describe("isUserRejection", () => {
  it("detects MetaMask and ethers rejection shapes", () => {
    expect(isUserRejection({ code: 4001 })).toBe(true);
    expect(isUserRejection({ code: "ACTION_REJECTED" })).toBe(true);
    expect(isUserRejection({ info: { error: { code: 4001 } } })).toBe(true);
    expect(isUserRejection({ error: { code: 4001 } })).toBe(true);
  });
  it("is false for other errors", () => {
    expect(isUserRejection(new Error("boom"))).toBe(false);
    expect(isUserRejection(undefined)).toBe(false);
    expect(isUserRejection({ code: 4902 })).toBe(false);
  });
});

describe("describeError for Orion Spread", () => {
  const spread = new Interface(SPREAD_ABI as unknown as string[]);
  const enc = (name: string, args: unknown[] = []) => spread.encodeErrorResult(name, args);

  it("turns every contract error into a readable message with 1-based recipient numbers", () => {
    expect(describeError({ data: enc("NoRecipients") })).toMatch(/at least one recipient/i);
    expect(describeError({ data: enc("TooManyRecipients", [301n]) })).toMatch(/too many recipients.*301/i);
    expect(describeError({ data: enc("AmountTooSmall") })).toMatch(/too small/i);
    expect(describeError({ data: enc("ZeroAddressRecipient", [4n]) })).toMatch(/number 5 of this batch.*zero address/i);
    expect(describeError({ data: enc("InvalidRecipient", [0n]) })).toMatch(/number 1 of this batch.*cannot receive/i);
    expect(describeError({ data: enc("NativeTransferFailed", [2n]) })).toMatch(/number 3 of this batch.*rejected the payment/i);
    expect(describeError({ data: enc("RefundFailed") })).toMatch(/refund of the remainder/i);
    expect(describeError({ data: enc("PlainTransfersNotAccepted") })).toMatch(/cannot be sent to this contract directly/i);
  });

  it("explains the standard ERC-20 failures the user can hit", () => {
    const erc = new Interface([
      "error ERC20InsufficientBalance(address sender, uint256 balance, uint256 needed)",
      "error ERC20InsufficientAllowance(address spender, uint256 allowance, uint256 needed)",
      "error SafeERC20FailedOperation(address token)",
      "error AddressEmptyCode(address target)",
    ]);
    const a = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
    expect(describeError({ data: erc.encodeErrorResult("ERC20InsufficientBalance", [a, 1n, 2n]) })).toMatch(/not have enough/i);
    expect(describeError({ data: erc.encodeErrorResult("ERC20InsufficientAllowance", [a, 1n, 2n]) })).toMatch(/allowance is too low/i);
    expect(describeError({ data: erc.encodeErrorResult("SafeERC20FailedOperation", [a]) })).toMatch(/rejected the transfer/i);
    expect(describeError({ data: erc.encodeErrorResult("AddressEmptyCode", [a]) })).toMatch(/not a token contract/i);
  });

  it("keeps decoding presale errors", () => {
    expect(describeError({ data: new Interface(PRESALE_ABI as unknown as string[]).encodeErrorResult("AlreadyClaimed") })).toMatch(/already claimed/i);
  });
});

describe("describeError", () => {
  it("handles user rejection", () => {
    expect(describeError({ code: 4001 })).toMatch(/rejected/i);
  });

  it("decodes custom errors at any nesting level", () => {
    const data = encode("BelowMinimum");
    expect(describeError({ data })).toMatch(/below the minimum/i);
    expect(describeError({ error: { data } })).toMatch(/below the minimum/i);
    expect(describeError({ info: { error: { data } } })).toMatch(/below the minimum/i);
  });

  it("decodes every known custom error to a friendly message", () => {
    const simple = ["ZeroAmount", "ExceedsWalletCap", "NothingToWithdraw", "NothingToClaim", "AlreadyClaimed"];
    for (const name of simple) {
      const msg = describeError({ data: encode(name) });
      expect(msg, name).not.toMatch(/Something went wrong/);
      expect(msg, name).not.toContain(name);
    }
    expect(describeError({ data: encode("InsufficientOrionBacking", [1n, 2n]) })).toMatch(/not fully backed/i);
    expect(describeError({ data: encode("PoolPriceMismatch", [1n, 2n]) })).toMatch(/unexpected price/i);
    expect(describeError({ data: encode("ReentrancyGuardReentrantCall") })).toMatch(/blocked/i);
  });

  it("explains WrongState with the current state", () => {
    expect(describeError({ data: encode("WrongState", [0]) })).toContain("Not started");
    expect(describeError({ data: encode("WrongState", [3]) })).toContain("Completed");
    expect(describeError({ data: encode("WrongState", [4]) })).toContain("Failed");
  });

  it("falls back for unknown selectors and provider codes", () => {
    expect(describeError({ data: "0xdeadbeef" })).toMatch(/something went wrong/i);
    expect(describeError({ code: "INSUFFICIENT_FUNDS" })).toMatch(/ETH/);
    expect(describeError({ code: "NETWORK_ERROR" })).toMatch(/network/i);
    expect(describeError({ code: -32002 })).toMatch(/already pending/i);
    expect(describeError({ shortMessage: "execution reverted" })).toContain("execution reverted");
    expect(describeError(new Error("kaboom"))).toContain("kaboom");
    expect(describeError(undefined)).toBe("Something went wrong.");
  });
});
