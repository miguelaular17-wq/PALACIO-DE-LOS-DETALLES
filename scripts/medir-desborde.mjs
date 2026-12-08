// Uso: node scripts/medir-desborde.mjs <url>  (requiere Edge con --remote-debugging-port=9333)
const url = process.argv[2];
const tabs = await (await fetch('http://127.0.0.1:9333/json/list')).json();
const tab = tabs.find((t) => t.type === 'page');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const i = ++id;
    pending.set(i, resolve);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m.result);
    pending.delete(m.id);
  }
};
await new Promise((r) => (ws.onopen = r));

function inspect() {
  const W = document.documentElement.clientWidth;
  const out = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || r.right <= W + 1) continue;
    const pr = el.parentElement?.getBoundingClientRect();
    if (pr && pr.right > W + 1) continue;
    const sel = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + '.' + [...el.classList].slice(0, 5).join('.');
    if (seen.has(sel)) continue;
    seen.add(sel);
    const cs = getComputedStyle(el);
    const p = el.parentElement;
    const psel = p ? p.tagName.toLowerCase() + '.' + [...p.classList].slice(0, 8).join('.') + (p.dataset.id ? ` [data-id=${p.dataset.id}]` : '') : '';
    out.push(`${sel} (padre: ${psel}) | right=${Math.round(r.right)} width=${Math.round(r.width)} ml=${cs.marginLeft} mr=${cs.marginRight} w=${cs.width} parentW=${Math.round(pr?.width ?? 0)}`);
  }
  return `viewport=${W} doc=${document.documentElement.scrollWidth}\n${out.slice(0, 15).join('\n')}`;
}

for (const [w, h] of [[1440, 1000], [390, 844]]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
  await send('Page.navigate', { url: `${url}${url.includes('?') ? '&' : '?'}pdnc=${Date.now()}` });
  await new Promise((r) => setTimeout(r, 9000));
  const expression = process.env.EXPR || `(${inspect})()`;
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  console.log(`== ${w}px ==\n${res.result.value}`);
  if (process.argv[3]) {
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const { writeFileSync } = await import('node:fs');
    writeFileSync(`${process.argv[3]}-${w}.png`, Buffer.from(shot.data, 'base64'));
  }
}
ws.close();
process.exit(0);
