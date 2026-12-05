import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('phones get WalletConnect for CRO, and open-in-wallet links for CRO and SOL', () => {
  const wc = src('../src/wallet/walletConnect.js');
  assert.match(wc, /https:\/\/wallet\.crypto\.com\/deeplink\/wc\?uri=\$\{encodeURIComponent\(uri\)\}/, 'Crypto.com Onchain WalletConnect link');
  assert.match(wc, /open: 'dfw:\/\/'/);
  assert.match(wc, /https:\/\/metamask\.app\.link\/wc\?uri=/);
  assert.match(wc, /chains: \[25\]/, 'the WalletConnect session is on Cronos mainnet');
  assert.match(wc, /showQrModal: false/);
  assert.match(wc, /https:\/\/link\.metamask\.io\/dapp\//);
  assert.match(wc, /https:\/\/phantom\.app\/ul\/browse\//);
  assert.match(wc, /https:\/\/solflare\.com\/ul\/v1\/browse\//);
  const pay = src('../src/wallet/chainPay.js');
  assert.match(pay, /if \(isMobileDevice\(\) && walletConnectEnabled\(\)\) return connectWalletConnect\(\);/);
  assert.match(pay, /showOpenInWallet\('sol'\)/);
  assert.match(pay, /walletConnectRequest\(activeEvm, args/);
});
