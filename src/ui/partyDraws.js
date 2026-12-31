// One scrollable tray. A slow voter must never hold up a second drop.
export class PartyDraws {
  rows = new Map();

  show(msg, choose) {
    if (typeof document === 'undefined' || !msg?.roll_id || this.rows.has(msg.roll_id)) return;
    if (!this.tray) {
      const tray = this.tray = document.createElement('section');
      tray.className = 'mmo-loot-roll';
      tray.setAttribute('aria-label', 'Party loot rolls');
      Object.assign(tray.style, {
        position: 'fixed', zIndex: '10020', right: 'max(10px, env(safe-area-inset-right))', top: '12%',
        width: 'min(352px, calc(100vw - 20px))', boxSizing: 'border-box', maxHeight: '48dvh',
        overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y', padding: '10px',
        borderRadius: '12px', background: '#171522f5', color: '#fff', border: '1px solid #b99a52',
        boxShadow: '0 12px 40px #000a', font: '14px system-ui', pointerEvents: 'auto',
      });
      const header = document.createElement('b');
      header.textContent = 'Party loot';
      tray.append(header);
      for (const type of ['pointerdown', 'touchstart', 'click', 'wheel']) {
        tray.addEventListener(type, e => e.stopPropagation());
      }
      document.body.append(tray);
      this.timer = setInterval(() => this.tick(), 250);
    }
    const id = msg.roll_id;
    const row = document.createElement('div');
    row.style.cssText = 'padding-top:8px;border-top:1px solid #504330;margin-top:8px;overflow-wrap:anywhere';
    const title = document.createElement('strong');
    title.textContent = String(msg.item?.id || 'Party drop').replaceAll('_', ' ') + ' ×' + (msg.item?.amount || 1);
    const info = document.createElement('div');
    info.style.cssText = 'margin:4px 0;color:#f0d49a';
    const controls = document.createElement('div');
    controls.style.cssText = 'display:flex;gap:8px';
    // A relative timer also works on phones with a skewed clock. World 1 owns the deadline.
    const ttl = msg.ttl_ms ?? (msg.expires_at - Date.now());
    const entry = { row, info, autoRoll: msg.auto_roll === true, total: msg.members?.length || 0, submitted: 0, end: performance.now() + ttl };
    for (const label of ['Roll', 'Pass']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'flex:1;min-height:42px;border:1px solid #9c8250;border-radius:7px;color:white;background:' +
        (label === 'Roll' ? '#74531e' : '#302c3b');
      b.onclick = () => {
        // Older servers accept "need". New servers give the same odds to both legacy choices.
        if (entry.choice || !choose(id, label === 'Roll' ? 'need' : 'pass')) return;
        entry.choice = label === 'Roll' ? 'Rolling' : 'Passed';
        controls.remove();
        this.tick();
      };
      controls.append(b);
    }
    row.append(title, info, controls);
    this.tray.append(row);
    this.rows.set(id, entry);
    this.tick();
  }

  tick() {
    const now = performance.now();
    for (const [id, r] of this.rows) {
      const left = Math.ceil((r.end - now) / 1000);
      if (!(left > 0)) { this.close(id); continue; }
      const line = [r.choice, left + 's', r.submitted + '/' + r.total + ' answered', !r.choice && (r.autoRoll ? 'Auto-roll at zero' : 'Vote before zero')].filter(Boolean).join(' · ');
      if (r.info.textContent !== line) r.info.textContent = line;
    }
  }

  close(id) {
    if (id != null) {
      this.rows.get(id)?.row.remove();
      this.rows.delete(id);
      if (this.rows.size) return;
    }
    clearInterval(this.timer);
    this.rows.clear();
    this.tray?.remove();
    this.tray = null;
  }
}
