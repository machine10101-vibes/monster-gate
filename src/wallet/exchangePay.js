/**
 * Wallet steps for crypto purchases on the Gilantre Exchange.
 *
 * The buyer's own wallet pays twice from one approval where the chain allows it: the seller's share to the seller's
 * payout wallet and the 5% Exchange fee to the Monster Gate treasury (the same wallets the Gate Pass is paid to).
 * Every leg carries the order's reference "MG-EXCHANGE:<order id>" on-chain where the chain has a memo.
 *
 *   KLV  one transaction, two Transfer contracts, memo in the transaction data (Klever Extension or Klever app)
 *   SOL  one transaction, two System transfers and a Memo instruction (Phantom, Solflare, Backpack)
 *   CRO  two transactions, fee first, memo in each data field (MetaMask, Crypto.com Onchain, WalletConnect)
 *   DASH two exact-amount payments from DashPay (scan or tap each link); World 1 finds them on-chain
 *
 * Nothing is signed without the player approving it in their wallet, and the treasury is checked against the
 * address built into the game before anything is sent, so a tampered quote cannot redirect the fee.
 */
import { TREASURY, coinById } from '../data/cryptoMarket.js';
import { connectCronosWallet, connectSolanaWallet, evmProvider, solanaProvider } from './chainPay.js';
import { isWalletConnect, walletConnectRequest } from './walletConnect.js';

const MEMO_PROGRAM = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
const MEMO_RE = /^MG-EXCHANGE:[0-9a-f-]{36}$/i;

const walletError = (error, fallback) => {
  if (error?.code === 4001 || /reject|denied|cancel/i.test(String(error?.message || ''))) {
    return new Error('The request was cancelled in your wallet. Nothing was sent.');
  }
  return error instanceof Error && error.message ? error : new Error(fallback);
};

/** Refuses an order whose fee does not go to the Monster Gate treasury, or whose amounts or reference are broken. */
export function checkOrder(order) {
  const coin = coinById(order?.chain);
  if (!coin) throw new Error('This order is for a coin the Exchange does not take.');
  if (order.treasury !== TREASURY[order.chain]) throw new Error('This order sends the fee to an unknown wallet. Close it and ask for a new quote.');
  if (!order.sellerAddress || order.sellerAddress === order.treasury) throw new Error('This order has no seller wallet. Close it and ask for a new quote.');
  if (!MEMO_RE.test(String(order.memo || '')) || !order.memo.toLowerCase().endsWith(String(order.orderId).toLowerCase())) {
    throw new Error('This order is missing its payment reference. Close it and ask for a new quote.');
  }
  const seller = BigInt(order.sellerAtomic);
  const fee = BigInt(order.feeAtomic);
  if (seller <= 0n || fee <= 0n || BigInt(order.totalAtomic) !== seller + fee) throw new Error('This order is invalid. Close it and ask for a new quote.');
  return { coin, seller, fee };
}

/** A dash: payment link for one leg of a DASH order. */
export function dashLegUri(order, leg) {
  checkOrder(order);
  const address = leg === 'seller' ? order.sellerAddress : order.treasury;
  const amount = leg === 'seller' ? order.sellerAmount : order.feeAmount;
  if (!/^\d+\.\d{8}$/.test(String(amount))) throw new Error('This DASH order is invalid. Close it and ask for a new quote.');
  return `dash:${address}?amount=${amount}`;
}

/** Which wallet a buyer pays from on this chain: asks the wallet to connect and share its address. */
export async function connectPayer(chain) {
  if (chain === 'cro') return connectCronosWallet();
  if (chain === 'sol') return connectSolanaWallet();
  if (chain === 'klv') return (await kleverWallet()).address;
  return '';
}

/** Whether a wallet for this chain is already in the page (extension or wallet app browser). */
export function walletPresent(chain) {
  if (typeof window === 'undefined') return false;
  if (chain === 'cro') return !!evmProvider();
  if (chain === 'sol') return !!solanaProvider();
  if (chain === 'klv') return !!window.kleverWeb;
  return false;
}

let kleverModules;
async function loadKlever() {
  if (!kleverModules) {
    const sources = [
      'https://esm.sh/@klever/connect@0.1.9?bundle&target=es2022',
      'https://cdn.jsdelivr.net/npm/@klever/connect@0.1.9/+esm',
    ];
    kleverModules = (async () => {
      let lastError;
      for (const source of sources) {
        try {
          return await import(/* @vite-ignore */ source);
        } catch (error) {
          lastError = error;
        }
      }
      const error = new Error('Klever Wallet support could not be loaded. Check your connection or content blocker, then try again.');
      error.cause = lastError;
      throw error;
    })();
  }
  try {
    return await kleverModules;
  } catch (error) {
    kleverModules = null;
    throw error;
  }
}

async function kleverWallet() {
  if (typeof window !== 'undefined' && !window.kleverWeb) {
    throw new Error('No Klever wallet found. Install the Klever Extension, or open Monster Gate in the Klever app’s browser.');
  }
  const { BrowserWallet, KleverProvider } = await loadKlever();
  const wallet = new BrowserWallet(new KleverProvider({ network: 'mainnet' }));
  try {
    await wallet.connect();
  } catch (error) {
    throw walletError(error, 'Your Klever wallet could not be connected.');
  }
  if (!/^klv1[02-9ac-hj-np-z]{58}$/.test(String(wallet.address || ''))) throw new Error('Your wallet did not share a Klever address.');
  return wallet;
}

/** KLV: one signed transaction with both transfers and the order memo. */
async function payKlever(order, onTx) {
  const { seller, fee } = checkOrder(order);
  const wallet = await kleverWallet();
  if (wallet.address !== order.payerAddress) throw new Error('The wallet approving this payment is not the wallet this order was quoted for. Ask for a new quote.');
  const transfer = (to, amount) => ({ contractType: 0, toAddress: to, receiver: to, amount: amount.toString() });
  let hash;
  try {
    const unsigned = await wallet.buildTransaction([transfer(order.sellerAddress, seller), transfer(order.treasury, fee)], [order.memoBase64]);
    const ext = window.kleverWeb;
    const signed = typeof unsigned?.toJSON === 'function' ? await wallet.signTransaction(unsigned) : await ext.signTransaction(unsigned);
    const hashes = await wallet.broadcastTransactions([signed]);
    hash = hashes?.[0];
  } catch (error) {
    throw walletError(error, 'The KLV payment could not be sent.');
  }
  const clean = String(hash?.hash || hash || '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(clean)) throw new Error('Klever did not return a transaction hash. Check your wallet before paying again.');
  await onTx({ sellerTx: clean, feeTx: clean });
  return { sellerTx: clean, feeTx: clean };
}

let solanaModules;
async function loadSolana() {
  if (!solanaModules) {
    const sources = [
      'https://esm.sh/@solana/web3.js@1.98.4?bundle&target=es2022',
      'https://cdn.jsdelivr.net/npm/@solana/web3.js@1.98.4/+esm',
    ];
    solanaModules = (async () => {
      let lastError;
      for (const source of sources) {
        try {
          return await import(/* @vite-ignore */ source);
        } catch (error) {
          lastError = error;
        }
      }
      const error = new Error('Solana support could not be loaded. Check your connection or content blocker, then try again.');
      error.cause = lastError;
      throw error;
    })();
  }
  try {
    return await solanaModules;
  } catch (error) {
    solanaModules = null;
    throw error;
  }
}

/** SOL: one transaction, two System transfers and the order memo. */
async function paySolana(order, onTx, getBlockhash) {
  const { seller, fee } = checkOrder(order);
  if (seller > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('This order is too large for one Solana transfer.');
  const provider = solanaProvider();
  const payer = await connectSolanaWallet();
  if (payer !== order.payerAddress) throw new Error('The wallet approving this payment is not the wallet this order was quoted for. Ask for a new quote.');
  const { PublicKey, Transaction, SystemProgram, TransactionInstruction } = await loadSolana();
  const { blockhash, lastValidBlockHeight } = await getBlockhash();
  const from = new PublicKey(payer);
  const tx = new Transaction({ feePayer: from, blockhash, lastValidBlockHeight });
  tx.add(SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(order.sellerAddress), lamports: Number(seller) }));
  tx.add(SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(order.treasury), lamports: Number(fee) }));
  tx.add(new TransactionInstruction({ programId: new PublicKey(MEMO_PROGRAM), keys: [], data: new TextEncoder().encode(order.memo) }));
  let result;
  try {
    result = await provider.signAndSendTransaction(tx);
  } catch (error) {
    throw walletError(error, 'The SOL payment could not be sent.');
  }
  const sig = String(typeof result === 'string' ? result : result?.signature || '').trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(sig)) throw new Error('Your wallet did not return a transaction signature. Check your wallet before paying again.');
  await onTx({ sellerTx: sig, feeTx: sig });
  return { sellerTx: sig, feeTx: sig };
}

/** CRO: the fee, then the seller's share; each hash is reported the moment the wallet returns it. */
async function payCronos(order, onTx, onStep) {
  const { seller, fee } = checkOrder(order);
  if (!/^0x[0-9a-f]+$/i.test(String(order.memoHex || ''))) throw new Error('This order is missing its payment reference. Ask for a new quote.');
  const from = await connectCronosWallet();
  if (from !== order.payerAddress) throw new Error('The wallet approving this payment is not the wallet this order was quoted for. Ask for a new quote.');
  const eth = evmProvider();
  const send = async (to, value, title) => {
    const args = { method: 'eth_sendTransaction', params: [{ from, to, value: `0x${value.toString(16)}`, data: order.memoHex }] };
    let hash;
    try {
      const injected = !eth || isWalletConnect(eth) ? null : eth;
      hash = injected ? await injected.request(args) : await walletConnectRequest(await connectCronosProvider(), args, { title, text: 'Open your wallet app, check the amount and approve, then come back here.' });
    } catch (error) {
      throw walletError(error, 'The CRO payment could not be sent.');
    }
    const clean = String(hash || '').trim().toLowerCase();
    if (!/^0x[0-9a-f]{64}$/.test(clean)) throw new Error('Your wallet did not return a transaction hash. Check your wallet before paying again.');
    return clean;
  };
  const out = { sellerTx: order.sellerTx || '', feeTx: order.feeTx || '' };
  if (!out.feeTx) {
    onStep?.('fee');
    out.feeTx = await send(order.treasury, fee, 'Approve the 5% Exchange fee');
    await onTx({ feeTx: out.feeTx });
  }
  if (!out.sellerTx) {
    onStep?.('seller');
    out.sellerTx = await send(order.sellerAddress, seller, 'Approve the payment to the seller');
    await onTx({ sellerTx: out.sellerTx });
  }
  return out;
}

/** The WalletConnect provider chainPay connected, when there is no injected wallet (phones). */
async function connectCronosProvider() {
  const { connectWalletConnect } = await import('./walletConnect.js');
  return connectWalletConnect();
}

/**
 * Pay an Exchange order from the buyer's wallet. `onTx({ sellerTx?, feeTx? })` must report each hash to World 1
 * (it is awaited, so a hash is never lost between two approvals). `onStep('fee' | 'seller')` tells the UI which
 * approval the wallet is showing. `getBlockhash()` gives a recent Solana blockhash. Not for DASH (see dashLegUri).
 */
export async function payExchangeOrder(order, { onTx, onStep, getBlockhash } = {}) {
  if (order.chain === 'klv') return payKlever(order, onTx);
  if (order.chain === 'sol') return paySolana(order, onTx, getBlockhash);
  if (order.chain === 'cro') return payCronos(order, onTx, onStep);
  throw new Error('Pay DASH orders from DashPay with the two payment links.');
}
