/**
 * A dark page with the instance's name while the instance is made, the first time a hunter goes in. Making it takes the
 * page's whole attention for a moment, and without this the picture would only stop.
 */
export function showEntering(name) {
  const page = document.createElement('div');
  page.id = 'entering';
  page.setAttribute('role', 'status');
  const sub = document.createElement('span');
  sub.textContent = 'Entering';
  const main = document.createElement('b');
  main.textContent = name;
  page.append(sub, main);
  document.body.append(page);
  return () => page.remove();
}

/** Runs `then` once the page has been painted as it is now. A tab out of sight paints nothing, so it waits 250 ms at most. */
export function afterPaint(then) {
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    then();
  };
  const timer = setTimeout(go, 250);
  requestAnimationFrame(() => requestAnimationFrame(go));
}

/**
 * The same page while a continent is made, with how far it has come. `set` takes 0 to 1; `fail` says it could not be made
 * and offers to load the page again.
 */
export function showCrossing(name) {
  const page = document.createElement('div');
  page.id = 'entering';
  page.className = 'crossing';
  page.setAttribute('role', 'status');
  const sub = document.createElement('span');
  sub.textContent = 'Travelling to';
  const main = document.createElement('b');
  main.textContent = name;
  const bar = document.createElement('i');
  const fill = document.createElement('u');
  bar.append(fill);
  page.append(sub, main, bar);
  document.body.append(page);
  return {
    set(p) {
      fill.style.width = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
    },
    fail() {
      sub.textContent = 'This land could not be loaded:';
      const again = document.createElement('button');
      again.type = 'button';
      again.className = 'cat-btn';
      again.textContent = 'Reload the game';
      again.onclick = () => location.reload();
      bar.replaceWith(again);
    },
    remove: () => page.remove(),
  };
}
