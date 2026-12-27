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
