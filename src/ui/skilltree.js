import { SKILL_SLOTS, slotLabel } from '../data/skillSlots.js';
import { CLASS_LIST, CLASSES, RESOURCE_NAME, SKILLS, TIER_POINTS, trainerSkills } from '../data/skills.js';
import { trainerHint } from '../data/classTrainers.js';
import { nextPointLevel } from '../data/talents.js';
import { HUNTER_LEVEL_MAX } from '../data/mounts.js';
import { resourceCost } from '../systems/skillcast.js';
import { paintSkillArt, paintTalentArt } from './skillIcons.js';

/** Paint a skill's icon on a canvas. */
export function paintSkillIcon(canvas, tint, skill) {
  if (!paintSkillArt(canvas, skill)) paintTalentArt(canvas, '', tint);
}

const KIND_LABEL = { passive: 'Passive', active: 'Active', special: 'Special' };

/** Node positions in a path: two talents per tier, side by side, and the capstone alone in the middle at the end. */
function nodePos(path) {
  const seen = {};
  return path.skills.map((raw) => {
    const t = raw.tier || 1;
    const i = (seen[t] = (seen[t] || 0) + 1) - 1;
    const row = path.skills.filter((r) => r.tier === t).length;
    return [row === 1 ? 1 : i * 2, t - 1];
  });
}

function spentIn(pr, path) {
  return pr.pathPoints(path.id);
}

function equippedBubbles(game) {
  const row = document.createElement('div');
  row.className = 'sk-bubbles';
  const eq = game.progress.equipped();
  eq.forEach((id, i) => {
    const skill = id && SKILLS[id];
    const b = document.createElement('div');
    b.className = 'sk-bubble' + (skill ? ' on' : '');
    const cv = document.createElement('canvas');
    if (skill) paintSkillIcon(cv, skill.color, skill);
    const num = document.createElement('b');
    num.textContent = String(i + 1);
    const name = document.createElement('span');
    name.textContent = skill ? skill.name : slotLabel(i, game.progress.classId);
    b.append(cv, num, name);
    row.appendChild(b);
  });
  return row;
}

export function mountSkillTree(body, game) {
  const root = document.createElement('div');
  root.className = 'sk-wrap';
  body.appendChild(root);
  let picking = !game.progress.classId;

  const paint = () => {
    // On a phone #panel-body scrolls; elsewhere the whole card does. Read the place before the tree is
    // emptied (an empty window is already back at the top) and put it back once it is drawn.
    const scrollers = [root.closest('.panel-card'), root.closest('#panel-body')].filter(Boolean);
    const keep = scrollers.map((el) => el.scrollTop);
    root.replaceChildren();
    if (picking || !game.progress.classId) paintPicker();
    else {
      paintTree();
      scrollers.forEach((el, i) => { el.scrollTop = keep[i]; });
    }
  };

  const paintPicker = () => {
    const intro = document.createElement('p');
    intro.className = 'sk-intro';
    const level = game.progress.hunterLevel;
    const banked = Math.max(0, level - 1);
    intro.textContent = `Choose a class. Warrior, Ranger, Mage, Paladin, and Rogue are all here. Class trainers in Oakhollow, Gilantre and Falenstine teach your skills for gold. The Talent Tree takes talent points: 2 to start, plus 1 for every Hunter level past 1 (Hunter level ${level}, ${banked} banked). Each path has four tiers of talents and ends in one capstone skill, the best that path has.`;
    root.appendChild(intro);
    const row = document.createElement('div');
    row.className = 'sk-pick';
    const cur = game.progress.classId;
    for (const cls of CLASS_LIST) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'sk-class';
      card.style.borderColor = cls.color;
      const cost = cur && cur !== cls.id ? 25 : 0;
      const paths = cls.paths.map((p) => p.name).join(' · ');
      card.innerHTML = `<b style="color:${cls.color}">${cls.name}</b><span>${cls.blurb}</span><small>${paths}</small><em>${cur === cls.id ? 'Current path' : cost ? `Switch · ${cost} gold` : 'Choose'}</em>`;
      card.disabled = cur === cls.id;
      card.onclick = () => {
        if (game.chooseClass(cls.id)) {
          picking = false;
          paint();
        }
      };
      row.appendChild(card);
    }
    root.appendChild(row);
    if (cur) {
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'sk-btn sk-back';
      back.textContent = 'Back to tree';
      back.onclick = () => {
        picking = false;
        paint();
      };
      root.appendChild(back);
    }
  };

  let sel = null;

  const paintTree = () => {
    const cls = CLASSES[game.progress.classId];
    const pr = game.progress;
    const pts = pr.skillPoints();
    const eq = pr.equipped();

    const head = document.createElement('div');
    head.className = 'sk-head';
    const learned = Object.values(pr.data.skills.learned).some((n) => n > 0);
    const attrRanks = pr.data.skills.attrs || {};
    const weaponRanks = pr.data.skills.weapons || {};
    const invested = learned || Object.values(attrRanks).some((n) => n > 0) || Object.values(weaponRanks).some((n) => n > 0);
    head.innerHTML = `<div><b style="color:${cls.color}">${cls.name}</b><span>${pointsLine(pr, pts)} · ${game.gold} gold</span>${trainerLine(pr)}${cls.passive ? `<span class="sk-passive"><b>${cls.passive.name}.</b> ${cls.passive.desc}</span>` : ''}</div>`;
    const actions = document.createElement('div');
    actions.className = 'sk-head-acts';
    const respec = document.createElement('button');
    respec.type = 'button';
    respec.className = 'sk-btn';
    respec.textContent = 'Respec · 15g';
    respec.disabled = !invested || game.gold < 15;
    respec.onclick = () => {
      if (game.respecSkills()) paint();
    };
    const change = document.createElement('button');
    change.type = 'button';
    change.className = 'sk-btn';
    change.textContent = 'Change class';
    change.onclick = () => {
      picking = true;
      paint();
    };
    actions.append(respec, change);
    head.appendChild(actions);
    root.appendChild(head);
    root.appendChild(equippedBubbles(game));

    const state = (s) => {
      const rank = pr.talentRank(s.id);
      if (rank >= (s.max || 1)) return 'learned';
      const why = pr.talentBlock(s.id);
      if (!why) return rank > 0 ? 'partial ready' : 'ready';
      if (/points left/.test(why)) return rank > 0 ? 'partial afford' : 'afford';
      return 'locked';
    };

    if (!sel) {
      const first = cls.paths.flatMap((p) => p.skills.map((raw) => SKILLS[raw.id])).find((s) => /ready/.test(state(s)));
      sel = { type: 'skill', id: (first || SKILLS[cls.paths[0].skills[0].id]).id };
    }

    const trees = document.createElement('div');
    trees.className = 'tt-trees';
    const best = Math.max(0, ...cls.paths.map((p) => spentIn(pr, p)));
    for (const path of cls.paths) {
      const spent = spentIn(pr, path);
      const col = document.createElement('section');
      col.className = 'tt-tree' + (spent && spent === best ? ' lead' : '');
      col.style.setProperty('--pc', path.color);

      const top = document.createElement('header');
      top.className = 'tt-head';
      const hico = document.createElement('canvas');
      hico.className = 'tt-hico';
      paintSkillIcon(hico, path.color, SKILLS[path.skills[0].id]);
      const pip = document.createElement('i');
      pip.textContent = String(spent);
      const name = document.createElement('b');
      name.textContent = path.name;
      top.append(hico, pip, name);
      col.appendChild(top);

      const grid = document.createElement('div');
      grid.className = 'tt-grid';
      const NODE = 52;
      const PX = 76;
      const PY = 62;
      const pos = nodePos(path);
      const rows = Math.max(...pos.map((p) => p[1])) + 1;
      grid.style.width = PX * 2 + NODE + 'px';
      grid.style.height = PY * (rows - 1) + NODE + 'px';
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'tt-lines');
      svg.setAttribute('width', String(PX * 2 + NODE));
      svg.setAttribute('height', String(PY * (rows - 1) + NODE));
      grid.appendChild(svg);
      // A spine down the middle: each segment lights once the tier below it opens.
      for (let r = 1; r < rows; r++) {
        const need = TIER_POINTS[r + 1] ?? 99;
        const link = spent >= need ? 'on' : 'off';
        const x = PX + NODE / 2;
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        line.setAttribute('d', `M${x} ${(r - 1) * PY + NODE / 2} V${r * PY + (r === rows - 1 ? -6 : NODE / 2)}`);
        line.setAttribute('class', 'tt-line ' + link);
        svg.appendChild(line);
        const gate = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        gate.setAttribute('x', String(x + 6));
        gate.setAttribute('y', String(r * PY - 8));
        gate.setAttribute('class', 'tt-gate ' + link);
        gate.textContent = `${Math.min(spent, need)}/${need}`;
        svg.appendChild(gate);
      }

      path.skills.forEach((raw, i) => {
        const s = SKILLS[raw.id];
        const [cx, cy] = pos[i];
        const x = cx * PX;
        const y = cy * PY;
        const st = state(s);
        const node = document.createElement('button');
        node.type = 'button';
        node.className = `tt-node ${st}${sel.type === 'skill' && sel.id === s.id ? ' sel' : ''}${s.capstone ? ' special capstone' : ' passive'}`;
        node.style.left = x + 'px';
        node.style.top = y + 'px';
        node.title = s.name;
        const cv = document.createElement('canvas');
        paintSkillIcon(cv, path.color, SKILLS[s.id]);
        node.appendChild(cv);
        const rank = document.createElement('em');
        rank.textContent = `${pr.talentRank(s.id)}/${s.max || 1}`;
        node.appendChild(rank);
        const slot = eq.indexOf(s.id);
        if (slot >= 0) {
          const key = document.createElement('u');
          key.textContent = String(slot + 1);
          node.appendChild(key);
        }
        node.onclick = () => {
          sel = { type: 'skill', id: s.id };
          paint();
        };
        grid.appendChild(node);
      });
      col.appendChild(grid);
      trees.appendChild(col);
    }
    root.appendChild(trees);

    const extra = document.createElement('div');
    extra.className = 'tt-extra';
    extra.appendChild(rankBand('Attributes', 'attr', cls.attributes || [], (id) => pr.attrRank(id), cls.color));
    extra.appendChild(rankBand('Weapon mastery', 'weapon', cls.weapons || [], (id) => pr.weaponRank(id), '#ffd23f', game.items[game.sel]?.style));
    root.appendChild(extra);

    root.appendChild(detail());

    function rankBand(title, type, list, rankOf, tint, heldStyle) {
      const sec = document.createElement('section');
      sec.className = 'tt-band';
      sec.style.setProperty('--pc', tint);
      const h = document.createElement('h3');
      h.textContent = title;
      sec.appendChild(h);
      const row = document.createElement('div');
      row.className = 'tt-row';
      for (const def of list) {
        const rank = rankOf(def.id);
        const node = document.createElement('button');
        node.type = 'button';
        const open = pts.left > 0 && rank < def.max;
        node.className = `tt-node ${rank > 0 ? 'learned' : open ? 'ready' : 'afford'}${sel.type === type && sel.id === def.id ? ' sel' : ''}${heldStyle === def.id ? ' held' : ''}`;
        node.title = def.name;
        const cv = document.createElement('canvas');
        paintTalentArt(cv, def.id, tint);
        node.appendChild(cv);
        const r = document.createElement('em');
        r.textContent = `${rank}/${def.max}`;
        node.appendChild(r);
        node.onclick = () => {
          sel = { type, id: def.id };
          paint();
        };
        row.appendChild(node);
      }
      sec.appendChild(row);
      return sec;
    }

    function detail() {
      const box = document.createElement('aside');
      box.className = 'tt-detail';
      const cv = document.createElement('canvas');
      cv.className = 'tt-dico';
      const info = document.createElement('div');
      info.className = 'tt-info';
      const acts = document.createElement('div');
      acts.className = 'tt-acts';
      const title = document.createElement('b');
      const meta = document.createElement('small');
      const text = document.createElement('p');

      if (sel.type === 'skill') {
        const s = SKILLS[sel.id];
        const st = state(s);
        box.style.setProperty('--pc', s.color);
        paintSkillIcon(cv, s.color, SKILLS[s.id] || s);
        title.textContent = s.name;
        const rank = pr.talentRank(s.id);
        const bits = [s.capstone ? 'Capstone skill' : 'Talent', `Tier ${s.tier}`, `Rank ${rank}/${s.max || 1}`];
        if (s.resource) bits.push(`${resourceCost(game, s)} ${RESOURCE_NAME[s.res]}`, `${s.cd}s cooldown`);
        meta.textContent = bits.join(' · ');
        text.textContent = s.desc;
        if (rank > 0 && s.kind !== 'passive') {
          SKILL_SLOTS.forEach(({ key: shortcut }, slot) => {
            const key = String(slot + 1);
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'sk-key' + (eq[slot] === s.id ? ' on' : '');
            b.textContent = key;
            b.title = eq[slot] === s.id ? `Take off action button ${key}` : `Place on action button ${key} (${shortcut})`;
            b.onclick = () => {
              game.equipSkill(slot, eq[slot] === s.id ? null : s.id);
              paint();
            };
            acts.appendChild(b);
          });
          const hint = document.createElement('span');
          hint.textContent = 'Place on a round button';
          acts.appendChild(hint);
        } else if (st === 'learned') {
          const on = document.createElement('span');
          on.className = 'tt-ok';
          on.textContent = s.max > 1 ? 'Every rank learned. Always on.' : 'Learned. Always on.';
          acts.appendChild(on);
        } else if (st === 'locked') {
          const lock = document.createElement('span');
          lock.className = 'tt-lock';
          lock.textContent = pr.talentBlock(s.id) || 'Locked.';
          acts.appendChild(lock);
        } else {
          const ready = /ready/.test(st);
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'sk-btn sk-learn';
          b.textContent = ready ? (rank > 0 ? `Rank ${rank + 1} · ${s.cost}` : `Learn · ${s.cost}`) : 'Need points';
          b.disabled = !ready;
          b.onclick = () => {
            if (game.learnSkill(s.id)) paint();
          };
          acts.appendChild(b);
        }
      } else {
        const list = sel.type === 'attr' ? cls.attributes : cls.weapons;
        const def = list.find((d) => d.id === sel.id);
        const rank = sel.type === 'attr' ? pr.attrRank(def.id) : pr.weaponRank(def.id);
        box.style.setProperty('--pc', sel.type === 'attr' ? cls.color : '#ffd23f');
        paintTalentArt(cv, def.id, sel.type === 'attr' ? cls.color : '#ffd23f');
        title.textContent = def.name;
        meta.textContent = `${sel.type === 'attr' ? 'Attribute' : 'Weapon mastery'} · rank ${rank}/${def.max}`;
        text.textContent = rank ? `${def.rankText(rank)}. ${def.blurb}` : def.blurb;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sk-btn sk-learn';
        b.textContent = rank >= def.max ? 'Max rank' : pts.left < 1 ? 'Need points' : 'Add rank · 1';
        b.disabled = rank >= def.max || pts.left < 1;
        b.onclick = () => {
          if (sel.type === 'attr' ? game.raiseAttr(def.id) : game.raiseWeapon(def.id)) paint();
        };
        acts.appendChild(b);
      }
      info.append(title, meta, text, acts);
      box.append(cv, info);
      return box;
    }
  };

  paint();
  return () => root.remove();
}

/** Starting points from the class pick, points from Hunter levels, and the Hunter level that grants the next one. */
export function pointsLine(pr, pts = pr.skillPoints()) {
  const fromLevels = Math.max(0, pts.earned - 2);
  const level = pr.hunterLevel;
  const earned = `${pts.earned} earned (2 starting${fromLevels ? ` + ${fromLevels} from Hunter levels` : ''})`;
  const next = level >= HUNTER_LEVEL_MAX ? 'Hunter level max reached' : `next point at Hunter level ${nextPointLevel(level)}`;
  return `${pts.left} point${pts.left === 1 ? '' : 's'} ready · ${pts.spent} spent of ${earned} · ${next}`;
}

/** Where a hunter who knows no trainer skill yet can learn one. Empty once they know one. */
export function trainerLine(pr) {
  const list = trainerSkills(pr.classId).filter(Boolean);
  if (!list.length || list.some((s) => pr.hasSkill(s.id))) return '';
  const hint = trainerHint(pr.classId, list[0]);
  return hint ? `<span class="sk-trainer-hint">${hint}</span>` : '';
}
