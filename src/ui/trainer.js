import * as THREE from 'three';
import { PETS, PET_ORDER } from '../data/pets.js';
import { CLASSES, RESOURCE_NAME, SKILLS } from '../data/skills.js';
import { ELEMENTAL_KINDS, buildElementalModel, poseElemental } from '../world/elementalModels.js';
import { animatePet, buildPetModel } from '../world/petModels.js';
import { paintSkillIcon } from './skilltree.js';

/**
 * A class trainer's panel: the class's skills, each taught for gold once the hunter's level is high enough.
 * The Gilantre ranger trainer is also the stable master, with a Stable tab to tame and choose a pet.
 */

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
}

/* ------------------------------ pet portraits ------------------------------ */

let stage = null;
const portraits = new Map();

/** A three-quarter render of a pet or an elemental, made once per kind and kept as an image. */
export function petPortrait(kind, px = 160) {
  const key = kind + ':' + px;
  if (portraits.has(key)) return portraits.get(key);
  let url = '';
  try {
    if (!stage) {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x000000, 0);
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a60, 1.3));
      const key1 = new THREE.DirectionalLight(0xfff2dc, 2.4);
      key1.position.set(3, 5, 4);
      const fill = new THREE.DirectionalLight(0xb8d0ff, 0.8);
      fill.position.set(-4, 2, -3);
      scene.add(key1, fill);
      stage = { renderer, scene, camera: new THREE.PerspectiveCamera(26, 1, 0.05, 50) };
      // A renderer that has lost its graphics hands out blank pictures even once they are back (catalog.js Stage):
      // it is let go, and the next portrait makes a new one.
      renderer.domElement.addEventListener('webglcontextlost', () => {
        if (stage?.renderer !== renderer) return;
        stage = null;
        try {
          renderer.dispose();
        } catch {
          /* it is gone already */
        }
      });
    }
    const { renderer, scene, camera } = stage;
    renderer.setSize(px, px, false);
    const el = ELEMENTAL_KINDS.includes(kind);
    const pet = el ? buildElementalModel(kind) : buildPetModel(kind);
    if (!el) animatePet(pet, 0.6, { speed: 0 });
    pet.root.rotation.y = el ? 0.35 : -0.65;
    scene.add(pet.root);
    if (el) {
      poseElemental(pet, 2.4);
      camera.position.set(0, 2.1, 7.7);
      camera.lookAt(0, 1.5, 0);
    } else {
      camera.position.set(0, 0.95, 3.1);
      camera.lookAt(0, 0.42, 0);
    }
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    url = renderer.domElement.toDataURL('image/png');
    scene.remove(pet.root);
    pet.dispose?.();
  } catch {
    url = '';
  }
  // Drawn while the browser had lost its graphics, it is blank: draw it again next time (engine/graphicsLoss.js).
  if (!stage || stage.renderer.getContext()?.isContextLost?.()) return '';
  portraits.set(key, url);
  return url;
}

/* --------------------------------- panel --------------------------------- */

export function mountTrainer(body, game, opts = {}) {
  const cls = CLASSES[opts.trainerClass];
  const pr = game.progress;
  const state = { tab: opts.tab || 'skills' };
  const hasStable = !!opts.stable;

  const paint = () => {
    body.innerHTML = '';
    const wrap = el('div', 'trn');
    body.appendChild(wrap);
    const intro = el('p', 'trn-intro', `<b>${esc(opts.npcName || 'Trainer')}</b>${esc(cls ? `${cls.name} Trainer` : 'Trainer')} · Your gold: <span class="trn-gold">${game.gold | 0}</span> · Level ${pr.hunterLevel || 1}`);
    wrap.appendChild(intro);
    if (hasStable) {
      const tabs = el('div', 'trn-tabs');
      for (const [id, label] of [['skills', 'Skills'], ['stable', 'Stable']]) {
        const b = el('button', 'cat-btn trn-tab' + (state.tab === id ? ' on' : ''), label);
        b.type = 'button';
        b.addEventListener('click', () => {
          state.tab = id;
          paint();
        });
        tabs.appendChild(b);
      }
      wrap.appendChild(tabs);
    }
    if (state.tab === 'stable' && hasStable) paintStable(wrap);
    else paintSkills(wrap);
  };

  const paintSkills = (wrap) => {
    if (!cls) return;
    if (pr.classId !== cls.id) {
      const who = CLASSES[pr.classId]?.name;
      wrap.appendChild(el('p', 'trn-note', `I only train ${cls.name}s. ${who ? `Find the ${who} trainer: there is one in Oakhollow, one in Gilantre and one in Falenstine.` : 'Choose a class first.'}`));
      return;
    }
    wrap.appendChild(el('p', 'trn-note', 'Learned skills go in your Spellbook. Drag them to an action bubble. Talents and capstones come from the Talent Tree.'));
    const list = el('div', 'trn-list');
    wrap.appendChild(list);
    const res = RESOURCE_NAME[cls.resource] || '';
    for (const raw of cls.trainer) {
      const s = SKILLS[raw.id];
      const done = pr.isTrained(s.id);
      const why = done ? null : pr.trainBlock(s.id);
      const row = el('div', 'trn-row' + (done ? ' done' : why ? ' locked' : ' ready'));
      const icon = document.createElement('canvas');
      icon.className = 'trn-icon';
      try {
        paintSkillIcon(icon, s.shape, cls.color, s);
      } catch {
        /* the icon is a nicety */
      }
      row.appendChild(icon);
      const text = el('div', 'trn-text', `<b>${esc(s.name)}</b><span class="trn-meta">Level ${s.level} · ${s.gold} gold${s.resource ? ` · ${s.resource} ${res}` : ''}${s.cd ? ` · ${s.cd}s` : ''}</span><span class="trn-desc">${esc(s.desc || '')}</span>`);
      row.appendChild(text);
      const btn = el('button', 'cat-btn go trn-learn', done ? 'Learned' : why && /level/i.test(why) ? `Lv ${s.level}` : 'Learn');
      btn.type = 'button';
      btn.disabled = done || !!why;
      if (why && !done) btn.title = why;
      btn.addEventListener('click', () => {
        if (game.trainSkill(s.id)) paint();
      });
      row.appendChild(btn);
      list.appendChild(row);
    }
  };

  const paintStable = (wrap) => {
    wrap.appendChild(el('p', 'trn-note', 'Each pet answers Call Pet once it is tamed. Only rangers can tame, and only one pet runs with you at a time.'));
    const grid = el('div', 'trn-pets');
    wrap.appendChild(grid);
    const pets = pr.pets;
    for (const id of PET_ORDER) {
      const pet = PETS[id];
      const owned = pr.ownsPet(id);
      const active = pets.active === id;
      const card = el('div', 'trn-pet' + (active ? ' active' : owned ? ' owned' : ''));
      const img = document.createElement('img');
      img.className = 'trn-pet-img';
      img.alt = pet.name;
      const url = petPortrait(id);
      if (url) img.src = url;
      card.appendChild(img);
      const stats = [
        ['Bite', pet.bite],
        ['Speed', pet.speed],
        ['Toughness', pet.tough],
        ['Bite rate', 1 / pet.biteGap],
      ].map(([k, v]) => `<i class="trn-stat"><span>${k}</span><em style="width:${Math.round(Math.min(1, v / 1.6) * 100)}%"></em></i>`).join('');
      card.appendChild(el('div', 'trn-pet-text', `<b>${esc(pet.name)}</b><span class="trn-meta">${owned ? (active ? 'Running with you' : 'Tamed') : `Level ${pet.level} · ${pet.gold} gold`}</span><span class="trn-desc">${esc(pet.blurb || '')}</span><span class="trn-meta">Special: ${esc(pet.pounce?.name || 'Pounce')}</span>${stats}`));
      const btn = el('button', 'cat-btn go trn-learn');
      btn.type = 'button';
      if (!owned) {
        const why = pr.tameBlock(id);
        btn.textContent = pet.gold ? `Tame · ${pet.gold}g` : 'Tame';
        btn.disabled = !!why;
        if (why) btn.title = why;
        btn.addEventListener('click', () => {
          if (game.tamePet(id)) paint();
        });
      } else {
        btn.textContent = active ? 'Active' : 'Take this one';
        btn.disabled = active;
        btn.addEventListener('click', () => {
          if (game.setActivePet(id)) paint();
        });
      }
      card.appendChild(btn);
      grid.appendChild(card);
    }
  };

  paint();
  return () => {
    body.innerHTML = '';
  };
}
