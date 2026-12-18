const puppeteer = require('puppeteer');

const username = process.env.GITHUB_USERNAME || 'santhoshkammari';
const CARD_W = 1200;
const CARD_H = 627;
const CELL = 18;   // px, integer keeps the SVG crisp at 1x
const GAP = 3;
const STEP = CELL + GAP;
// GitHub light-theme greens, bolder than the washed-out screenshot
const COLORS = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'];

(async () => {
  const browser = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 800 });

  await page.goto(`https://github.com/${username}`, {
    waitUntil: 'networkidle2',
    timeout: 30000,
  });

  // Wait for contribution graph to load
  await page.waitForSelector('.js-calendar-graph', { timeout: 15000 });

  const graph = await page.$('.js-calendar-graph');
  await graph.screenshot({ path: 'contribution-graph.png' });

  // Pull the heading ("N contributions in the last year") and every
  // calendar cell's date + level so we can draw our own crisp card.
  const data = await page.evaluate(() => {
    const root = document.querySelector('.js-calendar-graph');
    const seen = {};
    for (const el of root.querySelectorAll('[data-date]')) {
      const date = el.getAttribute('data-date');
      if (!date || seen[date]) continue;
      const lvl =
        el.getAttribute('data-level') ||
        (el.closest('[data-level]') || {}).getAttribute?.('data-level') ||
        (el.querySelector('[data-level]') || {}).getAttribute?.('data-level') ||
        '0';
      seen[date] = lvl;
    }
    let heading = '';
    for (const el of document.querySelectorAll('h1, h2, h3, p, span, div')) {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (/contributions in the last year/i.test(t) && t.length < 80 && (!heading || t.length < heading.length)) {
        heading = t;
      }
    }
    return { cells: seen, heading };
  });

  await browser.close();

  const card = renderCard(data, username);
  const browser2 = await puppeteer.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const page2 = await browser2.newPage();
  await page2.setViewport({ width: CARD_W, height: CARD_H, deviceScaleFactor: 1 });
  await page2.setContent(card, { waitUntil: 'load' });
  await page2.screenshot({
    path: 'linkedin-card.png',
    clip: { x: 0, y: 0, width: CARD_W, height: CARD_H },
  });
  await browser2.close();
  console.log(`Screenshot saved: linkedin-card.png (${CARD_W}x${CARD_H})`);
})();

// --- card renderer -------------------------------------------------------
const MS_DAY = 86400000;

function renderCard(data, username) {
  const entries = Object.entries(data.cells).sort(([a], [b]) => (a < b ? -1 : 1));
  if (!entries.length) throw new Error('no calendar cells extracted');
  const [minD] = entries[0];
  const heading = data.heading || 'Contributions in the last year';

  const dayMs = d => Date.parse(d + 'T00:00:00Z');
  const firstSunday = dayMs(minD) - new Date(minD + 'T00:00:00Z').getUTCDay() * MS_DAY;
  const col = d => Math.floor((dayMs(d) - firstSunday) / (7 * MS_DAY));
  const row = d => new Date(d + 'T00:00:00Z').getUTCDay(); // 0 = Sunday

  let maxCol = 0;
  const rects = [];
  const monthCols = {}; // month label -> column
  for (const [date, level] of entries) {
    const c = col(date), r = row(date);
    maxCol = Math.max(maxCol, c);
    const lv = Math.min(Math.max(parseInt(level, 10) || 0, 0), 4);
    rects.push(
      `<rect x="${c * STEP}" y="${r * STEP}" width="${CELL}" height="${CELL}" rx="2" fill="${COLORS[lv]}"/>`
    );
    const ym = date.slice(0, 7);
    if (!monthCols[ym] || date < monthCols[ym].first) monthCols[ym] = { first: date };
  }
  const cols = maxCol + 1;
  const gridW = cols * CELL + (cols - 1) * GAP;
  const gridH = 7 * CELL + 6 * GAP;

  // month label at the column holding the 1st of each month
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const months = Object.keys(monthCols).sort();
  const monthLabels = months.map(ym => {
    const [y, m] = ym.split('-').map(Number);
    const first = `${y}-${String(m).padStart(2, '0')}-01`;
    const d = first >= minD ? first : minD;
    return { label: MONTHS[m - 1], c: col(d) };
  });

  const labelW = 34; // day-of-week labels
  const blockW = labelW + 8 + gridW;
  const left = Math.round((CARD_W - blockW) / 2);
  // vertically center the whole content block: heading, subtitle, grid, legend
  const H1 = 40, SUB = 28, GAP1 = 12, GAP2 = 50, MONTH_H = 16, GAP3 = 30, LEG_H = 14;
  const total = H1 + GAP1 + SUB + GAP2 + MONTH_H + gridH + GAP3 + LEG_H;
  const y0 = Math.round((CARD_H - total) / 2);
  const top = y0 + H1 + GAP1 + SUB + GAP2; // grid top

  const DAY_NAMES = ['Mon', 'Wed', 'Fri'];
  const dayLabels = [1, 3, 5]
    .map((r, i) => `<text x="${labelW}" y="${top + r * STEP + CELL / 2 + 4}" text-anchor="end" class="dim">${DAY_NAMES[i]}</text>`)
    .join('');

  const monthSvg = monthLabels
    .map(m => `<text x="${left + labelW + 8 + m.c * STEP}" y="${top - 10}" class="dim">${m.label}</text>`)
    .join('');

  const legend = `<g transform="translate(${left + labelW + 8 + gridW - 150}, ${top + gridH + 26})">
    <text x="0" y="10" class="dim">Less</text>
    ${COLORS.map((c, i) => `<rect x="${34 + i * 16}" y="0" width="12" height="12" rx="2" fill="${c}"/>`).join('')}
    <text x="120" y="10" class="dim">More</text>
  </g>`;

  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
  html, body { margin: 0; padding: 0; width: ${CARD_W}px; height: ${CARD_H}px; background: #ffffff; }
  body { font-family: -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; }
  .head { position: absolute; top: ${y0}px; left: 0; right: 0; text-align: center; }
  .head h1 { margin: 0; font-size: 34px; font-weight: 600; color: #1f2328; }
  .head p { margin: 10px 0 0; font-size: 20px; color: #57606a; }
  svg text { font-family: -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; }
  svg .dim { fill: #57606a; font-size: 13px; }
</style></head><body>
  <div class="head"><h1>${heading}</h1><p>github.com/${username}</p></div>
  <svg width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}">
    ${monthSvg}${dayLabels}
    <g transform="translate(${left + labelW + 8}, ${top})">${rects.join('')}</g>
    ${legend}
  </svg>
</body></html>`;
}
