# Gate Pass payments (KLV, CRO, SOL) and player referrals

## Paying for a Gate Pass

The Gate Pass window has a **Pay with** row at the bottom. Its KLV, CRO and SOL logos are buttons that switch the window to that token. The prices are the same in every token: $5 for 30 days, $27 for 6 months, $48 for 12 months.

| Token | Chain | Vault | Price feed | Wallets |
|---|---|---|---|---|
| KLV | Klever mainnet | `klv1mhrz0thhdsu4rznyfa27c9jr8hwtnf9f4sf8ef2kajgkup4sdhyqfs0wtv` | Swopus KLV/USDT pool | Klever extension/app (the linked wallet) |
| CRO | Cronos EVM mainnet (chain 25) | `0x68a42935ee376ef1442581FDd23A021055966cca` | Crypto.com CRO_USD | MetaMask, Crypto.com Onchain, any EIP-1193 wallet |
| SOL | Solana mainnet | `6dmC3FVKFiqFjJNmo5oSHwBdKtk7Jbr46B7rFaB63hkM` | Crypto.com SOL_USD (Coinbase as a fallback) | Phantom, Solflare, any wallet that injects `window.solana` |

The flow is the same for each token. The window gets a quote that is valid for 10 minutes, the player approves the exact amount in their wallet, and the server confirms the transfer on-chain before it activates the pass.

CRO and SOL transfers carry the text `MG-GATEPASS:<quote id>` on-chain. On Cronos it goes in the transaction's data field, and on Solana it goes in a Memo instruction. The server accepts a transfer only when all of these are true:

- the memo names a quote that belongs to the signed-in account
- the transfer comes from the wallet the quote was made for
- it pays at least the quoted amount to the vault
- it was sent within the quote window (plus 5 minutes of grace)

Because the memo ties the payment to one account, nobody else can claim it. A player whose window closed can paste the transaction id into the "Already paid?" field, and the window also resumes the check by itself the next time it opens.

**Logos:** the CRO and SOL buttons load `public/brand/cro-logo.png` and `public/brand/sol-logo.png`. Add the official files from the Cronos and Solana brand kits there. Until a file is present, the button shows a plain token badge.

**Optional edge function secrets:** `CRONOS_RPC_URL` (default `https://evm.cronos.org`) and `SOLANA_RPC_URL` (default `https://api.mainnet-beta.solana.com`). For production, set `SOLANA_RPC_URL` to a dedicated RPC (Helius, QuickNode, Triton and so on), because the public endpoint is rate-limited.

## Referrals

- **Settings → Refer & Earn** shows the player's link (`https://monstergate.online/?ref=CODE`), the hunters who joined through it, the totals earned, received, awaiting payout and missed, and the payout wallets.
- A `?ref=` code is kept on the device for 30 days. The first time that account opens the Gate Pass check, the code is attached to the account. A code is refused if it is the player's own code, if the account already has a referrer, if the referrer was referred by this account, or if the account has already paid for a Gate Pass.
- When a referred player's payment is confirmed, the referrer earns **5% of the quoted subscription amount, in the same token**. The fee is booked in the same database transaction as the payment (`activate_membership_payment`).
- **No payout wallet for that token = no fee.** If the referrer has no payout wallet connected for the token the referred player paid in, the reward is recorded as `forfeited`. The page shows it as "Missed — connect a … wallet".
- Players connect their payout wallets on the referral page, one per token: Klever (or their linked wallet) for KLV, a Cronos wallet for CRO and a Solana wallet for SOL. They can also paste an address instead.
- Payouts are sent by hand. The guild ledger's Subscriptions tab lists **Referral payouts owed**, one line per referrer and token, with the current payout wallet. Send the amount, paste the transaction id and select **Mark paid**. The player then sees the fee as received.

## Database

Migration `20261205200000_gate_pass_multichain_referrals.sql`:

- adds `chain` and `payer_address` to quotes and payments
- changes payment amounts to `numeric(40,0)`, because CRO has 18 decimals
- adds `referral_codes`, `referrals` and `referral_rewards`
- adds `claim_referral`, `activate_membership_payment` and `mark_referral_rewards_paid`

`activate_membership_payment` also extends `paid_expires_at` again. This was lost when the tiers migration replaced `activate_membership_service`.

## Character slots

- Every account holds **1 character for free**. Up to **4 more slots** can be bought at **$5 each** (5 characters at most), in KLV, CRO or SOL through the same pay window as the Gate Pass.
- Accounts that already had more than one character when slots launched keep them all for free (`character_slots.base`); they can buy slots on top up to 5.
- A slot quote is a `membership_quotes` row with `product = 'slot'`, `duration_days = 0`, `usd_amount = 5.00` (3.00 before December 9, 2026). Activation (`activate_membership_payment`) adds one to `character_slots.purchased` instead of extending the membership, records the payment with `product = 'slot'`, and books the referrer's 5% exactly like a Gate Pass payment.
- `membership` op `slots` returns `{ limit, base, purchased, max, canBuy }`; character select uses it to show "n / limit character slots" and turns Create Character into **Unlock Slot · $5** when every slot is in use.
- The limit is enforced when creating or restoring a character in the game. The account save itself does not reject extra characters yet.
