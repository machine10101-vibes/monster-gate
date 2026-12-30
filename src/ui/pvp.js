import { teamUnavailable } from './coliseumBits.js';
import { PVP_BRACKETS, pvpView } from '../data/pvpLog.js';
import { rankProgress } from '../data/combatPoints.js';
import { RANK_LETTERS, rankIndex } from '../data/pvpRank.js';
import { PVP_LEVEL, pvpTier, tierRange } from '../data/pvpTiers.js';
import { characterTabs } from './charTabs.js';
import { battlesHtml } from './coliseumRecord.js';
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
  const note = teamUnavailable(members);
  if (note) return { ready: false, names, note };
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
    const level = game.progress?.hunterLevel || 1;
    const levels = pvpTier(level);
    const key = JSON.stringify([rec, level, game.mmo?.you?.id, game.mmo?.party?.leader, game.mmo?.party?.members?.map(m => [m.id, m.name, m.online, m.hp === 0]), new Date().toISOString().slice(0, 10)]);
    if (key === shown) return;
    shown = key;
    body.innerHTML = '';
    const view = pvpView(rec.log, Date.now());
    const name = game.character?.name || 'Hunter';
    const tier = rankIndex(rec.rating);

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
    who.innerHTML = `<b>${esc(name)}</b><span>${esc(game.progress?.className || 'Hunter')} · Hunter Rank <em class="pvp-letter r${tier}">${RANK_LETTERS[tier]}</em> · ${levels ? `Levels ${tierRange(levels)}` : `Level ${level}`}</span>`;
    const table = document.createElement('table');
    table.className = 'pvp-record';
    const life = { kills: view.kills, wins: rec.wins, losses: rec.losses };
    const row = (label, key) => `<tr><th>${label}</th><td>${fmt(view.today[key])}</td><td>${fmt(view.yesterday[key])}</td><td>${fmt(life[key])}</td></tr>`;
    table.innerHTML = `<thead><tr><th></th><th>Today</th><th>Yesterday</th><th>Lifetime</th></tr></thead><tbody>${row('Kills', 'kills')}${row('Wins', 'wins')}${row('Losses', 'losses')}</tbody>`;
    head.append(portrait, who, table);
    root.appendChild(head);

    // Combat Points with how far it is to the next rank letter, and the way into a match from anywhere: the walk to
    // Gilantre is not what keeps a hunter from a fight.
    const arena = document.createElement('div');
    arena.className = 'pvp-arena';
    const rank = rankProgress(rec.rating);
    arena.innerHTML = `<span>Combat Points</span><b>${fmt(rec.rating)}</b><div><i class="pvp-bar"><em style="width:${(rank.into * 100).toFixed(1)}%"></em></i><small>${rank.next ? `${fmt(rank.left)} to rank ${rank.next}` : 'The highest rank'}</small></div>`;
    const board = document.createElement('button');
    board.type = 'button';
    board.className = 'pvp-link main';
    board.textContent = levels ? 'Sign up for a match' : `Opens at level ${PVP_LEVEL}`;
    board.onclick = () => {
      if (!game.mmo?.pvpBoard || game.mmo.you?.guest !== false) { game.hud.toast('Sign in to World 1 to sign up for the Colosseum', 2400); return; }
      game.hud.closePanel();
      game.mmo.showPvpPanel({ away: true });
    };
    arena.appendChild(board);
    root.appendChild(arena);

    // One card per bracket.
    const teams = document.createElement('div');
    teams.className = 'pvp-teams';
    const party = game.mmo?.party ? { ...game.mmo.party, you: game.mmo.you?.id } : null;
    for (const mode of PVP_BRACKETS) {
      const def = BRACKETS[mode];
      const stats = view.brackets[mode];
      const team = bracketTeam(mode, name, party);
      const card = document.createElement('div');
      card.className = 'pvp-team' + (team.ready ? '' : ' empty');
      card.dataset.bracket = mode;
      card.style.setProperty('--banner', def.color);
      const record = (label, wins, losses) => `<span><small>${label}</small><b>${fmt(wins)} – ${fmt(losses)}</b><small>${wins + losses ? `${winPercent(wins, losses)} won` : 'No matches'}</small></span>`;
      card.innerHTML = `
        <div class="pvp-banner"><b>${mode}</b></div>
        <div class="pvp-team-main">
          <b>${esc(def.title)}</b>
          <div class="pvp-roster">${team.ready ? team.names.map((n) => `<i>${esc(n)}</i>`).join('') : ''}<small>${esc(team.note)}</small></div>
        </div>
        <div class="pvp-sums">
          ${record('This week', stats.weekWins, stats.weekLosses)}
          ${record('Lifetime', stats.wins, stats.losses)}
          <span class="pts"><small>${mode === '1v1' ? 'Points' : 'Team points'}</small><b>${fmt(stats.rating)}</b></span>
        </div>`;
      teams.appendChild(card);
    }
    root.appendChild(teams);

    if (view.recent.length) {
      const last = document.createElement('div');
      last.className = 'pvp-last';
      last.innerHTML = `<h4>Last battles</h4>${battlesHtml(view.recent.slice(0, 5), Date.now())}`;
      root.appendChild(last);
    }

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
    note.textContent = 'Wins earn the Combat Points that set your rank. Weeks reset Monday 00:00 UTC.';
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
