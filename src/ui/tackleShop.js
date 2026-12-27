import { TACKLE, TACKLE_SHOP, tacklePrice } from '../data/fishingTackle.js';
import { TOOLS } from '../data/gathering.js';
import { isWorldOnline } from '../net/worldPlay.js';
import { flushThumbs, renderThumb } from './catalog.js';

const toolOf = (id) => TOOLS.find((t) => t.id === id);

/**
 * Buys one fishing tool. World 1 takes the gold and records the tool first, so the next cast is allowed at once;
 * only then does it join this hunter's Tools tab.
 */
export async function buyTackle(game, id) {
  const price = tacklePrice(id);
  const tool = toolOf(id);
  if (price === null || !tool || game.tackleBuying || !game.player || game.player.dead) return false;
  if (game.journal.hasTool(id)) {
    game.hud.toast(`You already have a ${tool.name}.`, 1800);
    return false;
  }
  if (game.gold < price) {
    game.hud.toast('Not enough gold', 1400);
    return false;
  }
  game.tackleBuying = id;
  try {
    let paid = price;
    if (isWorldOnline(globalThis.location?.search || '')) {
      if (!game.mmo?.marketReady) {
        game.hud.toast('Reconnect to World 1 before buying.', 2400);
        return false;
      }
      // World 1 judges its own purse: tell it what was just earned before it is asked to take the price.
      game.mmo.flushSpend?.();
      const result = await game.mmo.send('tackle_buy', { tool: id });
      if (!result.ok) {
        game.hud.toast(result.message || 'The stall cannot sell that just now.', 3000);
        return false;
      }
      paid = Math.max(0, Number(result.paid) || 0);
      if (paid) game.worldGold(-paid);
    } else {
      game.addGold(-paid);
    }
    game.journal.grantTool(id);
    // Granting keeps it on this device only: send it to the account now, not at the next autosave.
    game.journal.persist();
    game.itemsChanged?.();
    game.audio.coin();
    game.hud.toast(`Bought ${tool.name}. It is in your Tools.`, 2400);
    game.progress.act?.('buy', 1, id);
    return true;
  } finally {
    game.tackleBuying = null;
  }
}

/** "Shrimp (1), Bait fish (5)": what a tool lands and the Fishing level each asks. */
export const tackleFish = (ware) => ware.fish.map((f) => `${f.name} (${f.level})`).join(', ');

export function mountTackleShop(body, game, { npcName = TACKLE_SHOP.keeper } = {}) {
  let open = true;
  const paint = () => {
    if (!open) return;
    const top = body.scrollTop;
    body.innerHTML = '';
    const shop = document.createElement('div');
    shop.className = 'alc-shop tackle-shop';
    body.appendChild(shop);
    const intro = document.createElement('p');
    intro.className = 'alc-intro';
    intro.innerHTML = `<b>${npcName}</b>Everything a hunter needs to fish, from the first shrimp to the giant squid. The number beside a fish is the Fishing level it asks.`;
    shop.appendChild(intro);
    const gold = document.createElement('p');
    gold.className = 'alc-gold';
    gold.textContent = `Your gold: ${game.gold} · Fishing level ${game.progress.level('fishing')}`;
    shop.appendChild(gold);
    for (const ware of TACKLE) {
      const tool = toolOf(ware.id);
      const owned = game.journal.hasTool(ware.id);
      const row = document.createElement('div');
      row.className = 'alc-row';
      row.dataset.tool = ware.id;
      row.appendChild(renderThumb({ kind: 'held', id: tool.held }, 96));
      const info = document.createElement('div');
      info.className = 'alc-info';
      info.innerHTML = `<b>${tool.name}</b><span>Catches ${tackleFish(ware)}</span><small>From Fishing level ${ware.level}</small>`;
      row.appendChild(info);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'alc-buy';
      b.textContent = owned ? 'Owned' : `Buy  ${ware.price}g`;
      b.disabled = owned || game.gold < ware.price || !!game.tackleBuying;
      b.onclick = () => {
        const buying = buyTackle(game, ware.id);
        paint();
        void buying.finally(paint);
      };
      row.appendChild(b);
      shop.appendChild(row);
    }
    body.scrollTop = top;
    flushThumbs();
  };
  paint();
  return () => { open = false; };
}
