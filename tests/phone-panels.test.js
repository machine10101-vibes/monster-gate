import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('on a portrait phone only the window body scrolls, under a fixed title', () => {
  const css = src('../src/style.css');
  const block = css.slice(css.indexOf('/* Every window on a portrait phone'));
  assert.match(block, /@media \(max-aspect-ratio: 1\/1\) \{\s*body\.touch \.panel-card \{ display: flex; flex-direction: column; overflow: hidden; \}/);
  assert.match(block, /body\.touch #panel-body \{ flex: 1 1 auto; min-height: 0; overflow: auto;/);
});

test('the talent tree keeps its place whichever element scrolls', () => {
  const js = src('../src/ui/skilltree.js');
  assert.match(js, /root\.closest\('\.panel-card'\), root\.closest\('#panel-body'\)/);
  assert.ok(js.indexOf('const keep = scrollers.map') < js.indexOf('root.replaceChildren()'), 'read before the tree is emptied');
});

test('the Carving Knife window uses the phone shop layout', () => {
  const js = src('../src/ui/smithy.js');
  const carve = js.slice(js.indexOf('export function mountCarve'));
  assert.match(carve, /shop\.className = 'alc-shop carve-shop'/);
  assert.doesNotMatch(carve.slice(0, carve.indexOf('\n}\n')), /body\.appendChild\((intro|row|note|have)\)/);
  assert.match(src('../src/style.css'), /\.carve-shop \.smith-acts \{ flex: 1 1 100%/);
});

test('the item merchant and the Exchange have a phone layout', () => {
  const js = src('../src/ui/hud.js');
  const market = js.slice(js.indexOf('function mountMarket'));
  assert.match(market, /shop\.className = 'merchant-shop'/);
  const css = src('../src/style.css');
  assert.match(css, /\.merchant-shop \.merchant-row \{ flex-wrap: wrap;/);
  assert.match(css, /body\.touch \.panel-card \.ex:has\(> \.ex-tabs\) > \.ex-head \{ grid-area: 1 \/ 2; \}/);
});

test('the crypto payment window has a phone layout, two columns in landscape', () => {
  const css = src('../src/style.css');
  assert.match(css, /body\.touch \.panel-card \.ex \.ex-pay-x \{[^}]*width: 44px; height: 44px;/);
  assert.match(css, /body\.touch \.panel-card \.ex \.ex-pay \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\);/);
  // The layout rests on the order renderQuote and renderPaying add things: price, two amounts, time left, note, button.
  const js = src('../src/ui/exchangeCrypto.js');
  const quote = js.slice(js.indexOf('function renderQuote'), js.indexOf('function requote'));
  const at = ['ex-pay-total', 'order.sellerAmount', 'order.feeAmount', 'ex-pay-left', "'ex-go'", 'ex-ask-row'].map((k) => quote.indexOf(k));
  assert.ok(at.every((n, i) => n > 0 && (!i || n > at[i - 1])), at.join(','));
});

test('the Gate Pass payment window has a phone layout with the buy button always in view', () => {
  const css = src('../src/wallet/membership.css');
  const phone = css.slice(css.indexOf('@media (max-width: 600px), (max-height: 520px) {'));
  assert.ok(phone.length < css.length, 'the phone block exists');
  assert.match(phone, /\.mg-gatepass-close \{[^}]*width: 44px; height: 44px;/);
  assert.match(phone, /\.mg-gatepass-actions \{ position: sticky; bottom: 0;/);
  assert.match(phone, /\.mg-gatepass-code-input \{[^}]*font-size: 16px;/, 'a smaller field makes iOS zoom the page');
  assert.match(phone, /@media \(max-height: 520px\) \{\s*\.mg-gatepass-card \{\s*display: grid; grid-template-columns:/);
});
