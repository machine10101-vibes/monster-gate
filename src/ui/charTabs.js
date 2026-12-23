/**
 * The tab row along the bottom of the character screen: Character, Inventory, Stats, Talent Tree, Skills, PvP,
 * Pet for rangers and Elemental for mages. Each tab opens its own panel; the one showing is lit.
 */
export function characterTabList(game) {
  const tabs = [
    ['gear', 'Character'],
    ['bag', 'Inventory'],
    ['stats', 'Stats'],
    ['skills', 'Talent Tree'],
    ['spellbook', 'Skills'],
    ['pvp', 'PvP'],
  ];
  if (game?.progress?.classId === 'ranger') tabs.push(['pet', 'Pet']);
  if (game?.progress?.classId === 'mage') tabs.push(['pet', 'Elemental']);
  return tabs;
}

export function characterTabs(game, active) {
  const row = document.createElement('div');
  row.className = 'cg-tabs';
  for (const [id, label] of characterTabList(game)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.tab = id;
    b.className = 'cg-tab' + (id === active ? ' on' : '');
    b.textContent = label;
    if (id !== active) b.onclick = () => game.hud.openPanel(id, game);
    row.appendChild(b);
  }
  return row;
}
