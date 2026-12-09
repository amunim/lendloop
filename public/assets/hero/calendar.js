/* Demo calendar ("Every request for your tools in one list"): rebuilds the month around today so the
   past, the lent-out days and the sample requests stay true. Loaded without defer, right after the
   calendar, so the calendar loop reads the new data-start / data-end when it starts. */
(() => {
  const cal = document.querySelector('.ui-calendar[data-ui="calendar"]');
  if (!cal) return;
  const now = new Date();
  let y = now.getFullYear(), m = now.getMonth(), t = now.getDate();
  // everything sits within 14 days of the anchor; near a month's end, show next month instead
  if (t + 14 > new Date(y, m + 1, 0).getDate()) { m += 1; if (m > 11) { m = 0; y += 1; } t = 0; }
  const last = new Date(y, m + 1, 0).getDate();
  const mon = new Date(y, m, 1).toLocaleDateString('en-GB', { month: 'short' });
  const wd = (d, o) => new Date(y, m, d).toLocaleDateString('en-GB', { weekday: o });
  const S = t + 2, E = t + 4, MARK = t + 10, taken = [t + 6, t + 7, t + 8, t + 13, t + 14];

  const first = (new Date(y, m, 1).getDay() + 6) % 7; // Monday first
  const cells = [];
  for (let i = first; i > 0; i--) cells.push(`<span class="ui-cal__d is-out is-past"><b>${new Date(y, m, 1 - i).getDate()}</b></span>`);
  for (let d = 1; d <= last; d++) {
    const c = [d < t && 'is-past', d === t && 'is-today', d === S && 'is-start', d > S && d < E && 'is-in', d === E && 'is-end', d === MARK && 'is-mark', taken.includes(d) && 'is-taken'].filter(Boolean);
    cells.push(`<span class="ui-cal__d${c.length ? ' ' + c.join(' ') : ''}" data-d="${d}"><b>${d}</b></span>`);
  }
  for (let d = 1; cells.length % 7; d++) cells.push(`<span class="ui-cal__d is-out"><b>${d}</b></span>`);
  cal.querySelector('.ui-cal__days').innerHTML = cells.join('');

  cal.dataset.start = S; cal.dataset.end = E; cal.dataset.month = mon;
  cal.querySelector('.ui-cal__month').innerHTML = `${new Date(y, m, 1).toLocaleDateString('en-GB', { month: 'long' })} <span>${y}</span>`;
  cal.querySelector('[data-cal-range]').textContent = `${mon} ${S} – ${E}`;

  const ev = cal.querySelectorAll('.ui-cal__ev');
  [S, E, MARK].forEach((d, i) => { if (ev[i]) { ev[i].dataset.ev = d; ev[i].querySelector('.ui-cal__date').innerHTML = `<b>${d}</b><i>${mon}</i>`; } });
  if (ev[0]) ev[0].querySelector('.ui-cal__evsub').textContent = `Approved, back on ${wd(E, 'long')}`;
  if (ev[1]) ev[1].querySelector('.ui-cal__evsub').textContent = `Reminders start ${wd(E + 1, 'long')} if late`;

  // the inbox beside it asks for the same days
  const sub = (who, text) => { const r = [...document.querySelectorAll('.ui-win__row')].find((li) => li.querySelector('.ui-win__who')?.textContent === who); if (r) r.querySelector('.ui-win__sub').textContent = text; };
  sub('Sara Khan', `Hammer drill · ${S}–${E} ${mon}`);
  sub('Omar Malik', `Ladder 3 m · ${MARK} ${mon}`);
  sub('Jonas Abt', `Tile cutter · ${t + 6}–${t + 8} ${mon}`);
})();
