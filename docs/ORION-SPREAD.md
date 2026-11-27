# Orion Spread

Send a total amount of a token (or the native currency) to a list of wallets and split it **equally** in one
transaction. A typical use is an airdrop or a batch of identical payments.

- **Website:** <https://verifyorion.pages.dev/spread>
- **Contract (Base):** [`0x15E838A0916eB948A9Ee3e1Be5a968c395F88174`](https://basescan.org/address/0x15E838A0916eB948A9Ee3e1Be5a968c395F88174)
- **Status:** in development, **unaudited**, no protocol fee.

## Using the page

1. Connect MetaMask on Base and choose **ERC-20 token** (paste its address, or use the USDC button) or the native
   currency.
2. Choose **Split a total** (the total is divided by the number of wallets) or **Fixed amount per wallet** (for example
   1 token to every wallet).
3. Paste or upload (.txt / .csv) the addresses. Separators can be newlines, commas, semicolons or spaces. Invalid
   entries and duplicates are reported; duplicates are removed by default.
4. Review the summary: amount per wallet, total, what stays in your wallet, and the number of transactions.
5. Approve (exactly the amount, never unlimited) and send. Lists longer than 300 wallets are sent as several
   transactions; if one fails you can retry from that batch without resending the confirmed ones.

## Contract

```solidity
function spreadToken(IERC20 token, uint256 totalAmount, address[] calldata recipients)
    external returns (uint256 perRecipient, uint256 spent);
function spreadNative(address[] calldata recipients) external payable
    returns (uint256 perRecipient, uint256 spent);
function preview(uint256 total, uint256 count) external pure
    returns (uint256 perRecipient, uint256 spent, uint256 remainder);
uint256 public constant MAX_RECIPIENTS = 300;
event Spread(address indexed sender, address indexed token, uint256 recipients,
             uint256 amountPerRecipient, uint256 totalSent);
```

| Property | Detail |
|---|---|
| Equal split | each recipient gets `total / n`, rounded down |
| Remainder | never taken from an ERC-20 sender; refunded to a native-currency sender |
| Non-custodial | ERC-20 goes straight from sender to recipients; the contract holds nothing |
| Atomic | if one transfer fails, nothing moves |
| No privileges | no owner, admin, fee, pause or upgrade; plain ETH transfers are rejected |
| Rejected recipients | zero address, the contract itself, the token itself (ERC-20 mode); errors carry the index |
| Duplicates | **not** filtered on-chain: each occurrence gets a share (the website removes them by default) |
| Limit | 300 wallets per transaction |

## Cost

Measured on a fork of Base with the real USDC: a full batch of 300 recipients uses about **8.9 million gas**.
On 27 November 2026 (gas price 0.006 gwei, ETH ≈ 1,668 USD) that was about **0.09 USD per batch**, roughly
0.0003 USD per wallet. Gas prices on Base move a lot; this is a snapshot, not a promise.

## Caveats

- Tokens that charge a fee on transfer deliver a bit less to each wallet; the sender pays the exact split.
- A recipient that the token blocks (for example a USDC-blacklisted address) makes the whole batch revert.
- Do not use it to send unsolicited tokens or to spam wallets: wallets and explorers flag that, and it can hurt the
  reputation of the sender and of any website mentioned in the token.
