/**
 * Browser wallet helpers for Gate Pass payments in CRO (Cronos, EVM) and SOL (Solana), and for connecting
 * referral payout wallets. KLV payments stay in membership.js on the Klever SDK.
 *
 * Every payment carries the server quote's memo ("MG-GATEPASS:<quote id>") on-chain: in the transaction's
 * data field on Cronos and as a Memo instruction on Solana. The server matches the payment to the quote by
 * that memo, so the exact quote is paid even if the window is closed before the hash comes back.
 */
import {
  connectWalletConnect, isMobileDevice, isWalletConnect, showOpenInWallet, walletConnectEnabled, walletConnectRequest,
} from './walletConnect.js';

export const CRO_VAULT = '0x68a42935ee376ef1442581fdd23a021055966cca';
export const SOL_VAULT = '6dmC3FVKFiqFjJNmo5oSHwBdKtk7Jbr46B7rFaB63hkM';
const MEMO_PROGRAM = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
const CRONOS_CHAIN = {
  chainId: '0x19',
  chainName: 'Cronos Mainnet',
  nativeCurrency: { name: 'Cronos', symbol: 'CRO', decimals: 18 },
  rpcUrls: ['https://evm.cronos.org'],
  blockExplorerUrls: ['https://explorer.cronos.org'],
};
const EVM_ADDRESS = /^0x[0-9a-f]{40}$/;
const SOL_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const walletError = (error, fallback) => {
  if (error?.code === 4001 || /reject|denied|cancel/i.test(String(error?.message || ''))) {
    return new Error('The request was cancelled in your wallet. Nothing was sent.');
  }
  return error instanceof Error && error.message ? error : new Error(fallback);
};

// ---------------------------------------------------------------------------------------------------
// Cronos (any EIP-1193 wallet: MetaMask, Crypto.com Onchain, Rabby, wallet in-app browsers)
export function evmProvider() {
  if (typeof window === 'undefined') return null;
  const eth = window.ethereum;
  if (!eth) return null;
  const list = Array.isArray(eth.providers) && eth.providers.length ? eth.providers : [eth];
  return list.find((p) => p.isDeficonnectProvider || p.isCryptoCom) || list.find((p) => p.isMetaMask) || list[0];
}

/** The wallet that last connected for CRO: the injected one, or the phone wallet over WalletConnect. */
let activeEvm = null;

/** An injected wallet, or on a phone the Cronos wallet app over WalletConnect. */
async function resolveEvm() {
  const injected = evmProvider();
  if (injected) return injected;
  if (isMobileDevice() && walletConnectEnabled()) return connectWalletConnect();
  if (isMobileDevice()) {
    showOpenInWallet('cro');
    throw new Error('Open Monster Gate inside your Crypto.com Onchain or MetaMask app to pay in CRO.');
  }
  throw new Error('No Cronos wallet found. Install MetaMask or the Crypto.com Onchain extension, or open Monster Gate in your wallet app’s browser.');
}

async function ensureCronos(eth) {
  const current = await eth.request({ method: 'eth_chainId' });
  if (parseInt(current, 16) === 25) return;
  try {
    await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CRONOS_CHAIN.chainId }] });
  } catch (error) {
    if (error?.code === 4902 || /unrecognized|not been added|unknown chain/i.test(String(error?.message || ''))) {
      await eth.request({ method: 'wallet_addEthereumChain', params: [CRONOS_CHAIN] });
    } else {
      throw walletError(error, 'Switch your wallet to Cronos mainnet to pay in CRO.');
    }
  }
  const after = await eth.request({ method: 'eth_chainId' });
  if (parseInt(after, 16) !== 25) throw new Error('Switch your wallet to Cronos mainnet to pay in CRO.');
}

/** Ask the wallet for its account (and, for payments, move it to Cronos mainnet). Returns a lowercase 0x address. */
export async function connectCronosWallet({ switchChain = true } = {}) {
  let eth;
  try {
    eth = await resolveEvm();
  } catch (error) {
    throw walletError(error, 'Your Cronos wallet could not be connected.');
  }
  let accounts;
  try {
    accounts = isWalletConnect(eth) ? eth.accounts : await eth.request({ method: 'eth_requestAccounts' });
  } catch (error) {
    throw walletError(error, 'Your Cronos wallet could not be connected.');
  }
  activeEvm = eth;
  const address = String(accounts?.[0] || '').toLowerCase();
  if (!EVM_ADDRESS.test(address)) throw new Error('Your wallet did not share a Cronos address.');
  // A WalletConnect session is made on Cronos mainnet only, so there is nothing to switch.
  if (switchChain && !isWalletConnect(eth)) await ensureCronos(eth);
  return address;
}

/** Send the exact quoted CRO with the quote memo in the data field. Resolves to the 0x transaction hash. */
export async function sendCronosPayment(quote, expectedPayer) {
  if (String(quote?.receiverAddress || '').toLowerCase() !== CRO_VAULT) throw new Error('The CRO quote names an unknown vault. Refresh the quote.');
  if (!/^0x[0-9a-f]+$/i.test(String(quote?.memoHex || ''))) throw new Error('The CRO quote is missing its payment reference. Refresh the quote.');
  const from = await connectCronosWallet();
  if (from !== expectedPayer) throw new Error('The wallet approving this payment is not the wallet this CRO quote was made for. Refresh the quote.');
  const value = BigInt(quote.amountAtomic);
  if (value <= 0n) throw new Error('The CRO quote is invalid. Refresh the quote and try again.');
  let hash;
  try {
    const args = {
      method: 'eth_sendTransaction',
      params: [{ from, to: CRO_VAULT, value: `0x${value.toString(16)}`, data: quote.memoHex }],
    };
    hash = isWalletConnect(activeEvm)
      ? await walletConnectRequest(activeEvm, args, { title: 'Approve your CRO payment', text: 'Open your wallet app, check the amount and approve, then come back here.' })
      : await activeEvm.request(args);
  } catch (error) {
    throw walletError(error, 'The CRO payment could not be sent.');
  }
  const clean = String(hash || '').trim().toLowerCase();
  if (!/^0x[0-9a-f]{64}$/.test(clean)) throw new Error('Your wallet did not return a valid transaction hash. Check your wallet before trying again.');
  return clean;
}

// ---------------------------------------------------------------------------------------------------
// Solana (Phantom, Solflare, Backpack or any wallet that injects window.solana)
export function solanaProvider() {
  if (typeof window === 'undefined') return null;
  return window.phantom?.solana || window.solflare || window.backpack?.solana || window.solana || null;
}

export async function connectSolanaWallet() {
  const provider = solanaProvider();
  if (!provider) {
    if (isMobileDevice()) {
      showOpenInWallet('sol');
      throw new Error('Open Monster Gate inside your Phantom or Solflare app to pay in SOL.');
    }
    throw new Error('No Solana wallet found. Install Phantom or Solflare, or open Monster Gate in your wallet app’s browser.');
  }
  let result;
  try {
    result = await provider.connect();
  } catch (error) {
    throw walletError(error, 'Your Solana wallet could not be connected.');
  }
  const key = String((result?.publicKey || provider.publicKey)?.toString?.() || '');
  if (!SOL_ADDRESS.test(key)) throw new Error('Your wallet did not share a Solana address.');
  return key;
}

let solanaModules;
// Loaded only when a player pays in SOL. Retries across two ESM hosts, like the Klever payment SDK.
async function loadSolanaWeb3() {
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
      const error = new Error('Solana payment support could not be loaded. Check your connection or content blocker, then try again.');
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

/**
 * Send the exact quoted SOL with a Memo instruction. `getBlockhash` asks the server for a recent
 * blockhash (public Solana RPCs often refuse browser requests). Resolves to the transaction signature.
 */
export async function sendSolanaPayment(quote, expectedPayer, getBlockhash) {
  if (quote?.receiverAddress !== SOL_VAULT) throw new Error('The SOL quote names an unknown vault. Refresh the quote.');
  if (!/^MG-GATEPASS:[0-9a-f-]{36}$/i.test(String(quote?.memo || ''))) throw new Error('The SOL quote is missing its payment reference. Refresh the quote.');
  const lamports = BigInt(quote.amountAtomic);
  if (lamports <= 0n || lamports > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('The SOL quote is invalid. Refresh the quote and try again.');
  const provider = solanaProvider();
  const payer = await connectSolanaWallet();
  if (payer !== expectedPayer) throw new Error('The wallet approving this payment is not the wallet this SOL quote was made for. Refresh the quote.');
  const { PublicKey, Transaction, SystemProgram, TransactionInstruction } = await loadSolanaWeb3();
  const { blockhash, lastValidBlockHeight } = await getBlockhash();
  const from = new PublicKey(payer);
  const tx = new Transaction({ feePayer: from, blockhash, lastValidBlockHeight });
  tx.add(SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(SOL_VAULT), lamports: Number(lamports) }));
  tx.add(new TransactionInstruction({ programId: new PublicKey(MEMO_PROGRAM), keys: [], data: new TextEncoder().encode(quote.memo) }));
  let result;
  try {
    result = await provider.signAndSendTransaction(tx);
  } catch (error) {
    throw walletError(error, 'The SOL payment could not be sent.');
  }
  const signature = String(typeof result === 'string' ? result : result?.signature || '').trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(signature)) throw new Error('Your wallet did not return a valid transaction signature. Check your wallet before trying again.');
  return signature;
}
