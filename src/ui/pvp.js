import { PVP_BRACKETS, pvpView } from '../data/pvpLog.js';
import { RANK_FLOORS, RANK_LETTERS, rankIndex } from '../data/pvpRank.js';
import { characterTabs } from './charTabs.js';
import { paintHunterPortrait } from './hunterPortrait.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (n) => Math.floor(Number(n) || 0).toLocaleString('en-US');

/** Each Colosseum bracket's card: its banner colour and how many hunters make the team. */
export const BRACKETS = {
  '1v1': { title: 'Solo Duel', size: 1, color: '#b8453a' },
  '2v2': { title: 'Pair Bracket', size: 2, color: '#3a74b8' },
  '3v3': { title: 'Trio Bracket', size: 3, color: '#7a4ab8' },
};

/** Win share of games played, as a whole percent ("–" before the first game). */
export function winPercent(wins, losses) {
  const games = (wins | 0) + (losses | 0);
  return games ? `${Math.round(((wins | 0) / games) * 100)}%` : '–';
}

/**
 * Who fights in a bracket: the hunter alone for 1v1; for 2v2 and 3v3 their party. A hunter without a full party can
 * still sign up: the Colosseum fills the places left (server/pvpTeams.js).
 */
export function bracketTeam(mode, me, party) {
  const size = BRACKETS[mode]?.size || 1;
  if (size === 1) return { ready: true, names: [me], note: 'You fight alone.' };
  const members = Array.isArray(party?.members) ? party.members : [];
  if (members.length > size) return { ready: false, names: [], note: `Your party has ${members.length}. A team here holds ${size}.` };
  if (members.length < 2) return { ready: true, names: [me], note: size === 2 ? 'Sign up alone and be given a partner.' : 'Sign up alone and be given a team.' };
  const names = members.map((m) => m.name || 'Hunter');
  if (party.leader !== party.you) return { ready: true, names, note: 'Your party leader signs the team up.' };
  return { ready: true, names, note: members.length === size ? 'You lead this team.' : 'The last place will be filled for you.' };
}

/** The character screen's PvP tab: arena standing, daily record and the team in each bracket. */
export function mountPvp(body, game) {
  let alive = true;
  let shown = '';
  const paint = () => {
    if (!alive) return;
    const rec = game.pvpRecord || { rating: game.pvpRating ?? 1000, wins: 0, losses: 0, log: null };
    const key = JSON.stringify([rec, game.mmo?.party?.members?.map((m) => m.name), new Date().toISOString().slice(0, 10)]);
    if (key === shown) return;
    shown = key;
    body.innerHTML = '';
    const view = pvpView(rec.log, Date.now());
    const name = game.character?.name || 'Hunter';
    const rank = rankIndex(rec.rating);
    const letter = RANK_LETTERS[rank];
    const nextFloor = RANK_FLOORS[rank + 1];

    const root = document.createElement('div');
    root.className = 'pvp';

    // Header: portrait, name and the Today / Yesterday / Lifetime record.
    const head = document.createElement('div');
    head.className = 'pvp-head';
    const portrait = document.createElement('div');
    portrait.className = 'pvp-portrait';
    try {
      paintHunterPortrait(portrait, name, game.player?.lookOpts || null, game.player?.armorWorn, game.progress?.classId);
    } catch {
      portrait.textContent = name.slice(0, 1).toUpperCase();
    }
    const who = document.createElement('div');
    who.className = 'pvp-who';
    who.innerHTML = `<b>${esc(name)}</b><span>${esc(game.progress?.className || 'Hunter')} · Hunter Rank <em class="pvp-letter r${rank}">${letter}</em></span>`;
    const table = document.createElement('table');
    table.className = 'pvp-record';
    const life = { kills: view.kills, wins: rec.wins, losses: rec.losses };
    const row = (label, key) => `<tr><th>${label}</th><td>${fmt(view.today[key])}</td><td>${fmt(view.yesterday[key])}</td><td>${fmt(life[key])}</td></tr>`;
    table.innerHTML = `<thead><tr><th></th><th>Today</th><th>Yesterday</th><th>Lifetime</th></tr></thead><tbody>${row('Kills', 'kills')}${row('Wins', 'wins')}${row('Losses', 'losses')}</tbody>`;
    head.append(portrait, who, table);
    root.appendChild(head);

    // Arena rating, with how far it is to the next rank letter.
    const arena = document.createElement('div');
    arena.className = 'pvp-arena';
    const toNext = nextFloor ? `${fmt(nextFloor - rec.rating)} to rank ${RANK_LETTERS[rank + 1]}` : 'Highest rank';
    const lo = RANK_FLOORS[rank];
    const pct = nextFloor ? Math.max(0, Math.min(100, ((rec.rating - lo) / (nextFloor - lo)) * 100)) : 100;
    arena.innerHTML = `<span>Combat Points</span><b>${fmt(rec.rating)}</b><i class="pvp-bar"><em style="width:${pct.toFixed(1)}%"></em></i><small>${toNext}</small>`;
    root.appendChild(arena);

    // One card per bracket.
    const teams = document.createElement('div');
    teams.className = 'pvp-teams';
    const party = game.mmo?.party ? { ...game.mmo.party, you: game.mmo.you?.id } : null;
    for (const mode of PVP_BRACKETS) {
      const def = BRACKETS[mode];
      const stats = view.brackets[mode];
      const team = bracketTeam(mode, name, party);
      const weekGames = stats.weekWins + stats.weekLosses;
      const card = document.createElement('div');
      card.className = 'pvp-team' + (team.ready ? '' : ' empty');
      card.dataset.bracket = mode;
      card.style.setProperty('--banner', def.color);
      card.innerHTML = `
        <div class="pvp-banner"><b>${mode}</b></div>
        <div class="pvp-team-main">
          <div class="pvp-team-top"><b>${esc(def.title)}</b><span>${mode === '1v1' ? 'Points' : 'Team Points'} <em>${fmt(stats.rating)}</em></span></div>
          <div class="pvp-roster">${team.ready ? team.names.map((n) => `<i>${esc(n)}</i>`).join('') : ''}<small>${esc(team.note)}</small></div>
          <div class="pvp-week">
            <span class="pvp-week-label">This Week</span>
            <span><small>Games</small><b>${fmt(weekGames)}</b></span>
            <span><small>Win – Loss</small><b>${fmt(stats.weekWins)} – ${fmt(stats.weekLosses)}</b></span>
            <span><small>Win Rate</small><b>${winPercent(stats.weekWins, stats.weekLosses)}</b></span>
          </div>
          <div class="pvp-season">Lifetime ${fmt(stats.wins)} – ${fmt(stats.losses)} (${winPercent(stats.wins, stats.losses)})</div>
        </div>`;
      teams.appendChild(card);
    }
    root.appendChild(teams);

    const foot = document.createElement('div');
    foot.className = 'pvp-foot';
    const manage = document.createElement('button');
    manage.type = 'button';
    manage.className = 'pvp-link';
    manage.textContent = 'Manage your teams in Friends';
    manage.onclick = () => {
      game.socialTeamTab = true;
      game.hud.openPanel('friends', game);
    };
    const note = document.createElement('small');
    note.textContent = 'Sign up at the Gilantre Colosseum. Wins there earn the Combat Points your rank is read from. Weeks reset Monday 00:00 UTC.';
    foot.append(manage, note);
    root.appendChild(foot);

    root.appendChild(characterTabs(game, 'pvp'));
    body.appendChild(root);
  };
  paint();
  // A match can end while the tab is open: keep the numbers live.
  const timer = setInterval(paint, 5000);
  return () => {
    alive = false;
    clearInterval(timer);
    body.innerHTML = '';
  };
}
