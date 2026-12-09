/* Landing "record" section: the Ladder 3 m drawer from Listings, over the blurred page behind it.
   Every date is an offset from today, so the picture never goes stale. build(date) returns the dated
   parts as HTML; the page ships them pre-rendered and this script redraws them for the visitor's today. */
(function () {
  const DAY = 864e5;
  const ICON = {
    inbox: '<path d="M2.5 9h3l1 1.5h3l1-1.5h3"/><path d="M2.5 9 4 3.5h8L13.5 9v3.5h-11z"/>',
    out: '<path d="M9.5 3.5H12.5v3"/><path d="M12.5 3.5 7.5 8.5"/><path d="M11 9.5v3h-7.5v-7.5h3"/>',
    check: '<path d="m3.5 8.4 2.8 2.8 6.2-6.4"/>',
    alert: '<path d="M8 2.5 14 13H2z"/><path d="M8 6.5v3M8 11.2v.1"/>',
    plus: '<path d="M8 3v10M3 8h10"/>',
    send: '<path d="M14 2 7 9M14 2l-4.5 12-2.5-5-5-2.5z"/>',
  };
  const ic = (n) => `<svg class="ls-ic" viewBox="0 0 16 16" aria-hidden="true">${ICON[n]}</svg>`;
  const av = (name, tone) => `<span class="ls-av" data-tone="${tone}">${name[0]}</span>`;

  // the Ladder's loans, in days from today (inclusive ranges)
  const LOANS = [
    { who: 'Sara', tone: 2, a: 13, b: 15, asked: -1, kind: 'asked' },
    { who: 'Jo', tone: 5, a: 10, b: 10, asked: -2, kind: 'asked' },
    { who: 'Omar', tone: 4, a: 5, b: 7, asked: -4, kind: 'booked' },
    { who: 'Sam', tone: 3, a: -5, b: -2, asked: -9, kind: 'late' },
    { who: 'Ben', tone: 3, a: -18, b: -16, asked: -22, kind: 'back', back: -16 },
    { who: 'Lina', tone: 4, a: -32, b: -31, asked: -35, kind: 'back', back: -31 },
    { who: 'Rae', tone: 1, a: -50, b: -46, asked: -53, kind: 'back', back: -43 },
    { who: 'Priya', tone: 2, a: -64, b: -62, asked: -66, kind: 'back', back: -62 },
  ];
  const LISTED = -70;
  // last 12 weeks: share of each week out / late / booked (0–1); the ninth column is this week
  const WEEKS = [{ o: .43 }, {}, { o: .57, l: .43 }, { o: .29 }, {}, { o: .43 }, { o: .29 }, { o: .57 }, { o: .29, l: .29 }, { b: .43 }, { b: .14 }, {}];
  const NOW_COL = 8;

  function build(today) {
    const T = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    const at = (n) => new Date(T + n * DAY);
    const mon = (d) => d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
    const dm = (n) => `${at(n).getUTCDate()} ${mon(at(n))}`;
    const range = (a, b) => (a === b ? dm(a) : mon(at(a)) === mon(at(b)) ? `${at(a).getUTCDate()}–${dm(b)}` : `${dm(a)} – ${dm(b)}`);
    const month = at(0).getUTCMonth();

    // calendar: five weeks from the Monday of last week; the Sam loan went late the day after it was due
    const first = -7 - ((at(-7).getUTCDay() + 6) % 7);
    const segs = [];
    for (const l of LOANS) {
      if (l.kind === 'late') { segs.push({ l, a: l.a, b: l.b, k: 'out' }, { l, a: l.b + 1, b: 0, k: 'late', label: `${l.who} · late` }); }
      else if (l.kind !== 'back') segs.push({ l, a: l.a, b: l.b, k: l.kind });
      else segs.push({ l, a: l.a, b: l.b, k: 'back' });
    }
    let cal = '';
    for (let w = 0; w < 5; w++) {
      const ws = first + w * 7;
      let row = '';
      for (let i = 0; i < 7; i++) {
        const d = at(ws + i);
        row += `<span class="ls-day${d.getUTCMonth() !== month ? ' out' : ''}${ws + i === 0 ? ' now' : ''}"><b>${d.getUTCDate()}</b></span>`;
      }
      for (const s of segs) {
        const a = Math.max(s.a, ws), b = Math.min(s.b, ws + 6);
        if (a > b) continue;
        const lead = a === s.a && !s.label ? av(s.l.who, s.l.tone) : '';
        row += `<span class="ls-bar ${s.k}" style="grid-column:${a - ws + 1} / ${b - ws + 2}">${lead}${s.label || s.l.who}</span>`;
      }
      cal += `<div class="ls-week">${row}</div>`;
    }
    const head = at(0).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

    // weeks chart: a month label where a new month starts, "Now" on this week
    const monday = -((at(0).getUTCDay() + 6) % 7);
    let prev = '';
    const weeks = WEEKS.map((v, i) => {
      const m = mon(at(monday + (i - NOW_COL) * 7));
      const x = i === NOW_COL ? 'Now' : m !== prev ? m : '';
      prev = m;
      const bar = ['b', 'l', 'o'].filter((k) => v[k]).map((k) => `<i class="${{ o: 'out', l: 'late', b: 'booked' }[k]}" style="height:${v[k] * 100}%"></i>`).join('');
      return `<div class="ls-wk${i === NOW_COL ? ' now' : ''}"><span class="ls-wk__bar">${bar}</span><span class="ls-wk__x">${x}</span></div>`;
    }).join('');

    // journey, newest first, kept short: the latest request, the overdue loan, then the listing
    const STEP = {
      asked: ['hl', 'inbox', 'asked to borrow it', '<span class="ls-st hl">Requested</span>'],
      booked: ['on', 'out', 'has it booked', '<span class="ls-st ok">Approved</span>'],
      late: ['on', 'out', 'has it', '<span class="ls-st bad">Overdue</span>'],
      back: ['', 'check', 'brought it back', '<span class="ls-st done">Returned</span>'],
    };
    const journey = ['asked', 'late'].map((k) => LOANS.find((l) => l.kind === k)).map((l) => {
      const [dot, icon, verb, st] = STEP[l.kind];
      const lateBy = l.back !== undefined && l.back > l.b ? ` · ${l.back - l.b} days late` : '';
      const back = l.back !== undefined ? ` · back ${dm(l.back)}${lateBy}` : '';
      const msg = l.kind === 'late' ? `<small class="ls-msg">${ic('send')}Reminder sent · ${dm(0)}</small>` : '';
      return `<li><span class="ls-dot ${dot}">${ic(icon)}</span><span class="ls-jt"><span class="ls-jl">${av(l.who, l.tone)}<b>${l.who}</b> ${verb} ${st}</span><small>${range(l.a, l.b)} · asked ${dm(l.asked)}${back}</small>${msg}</span></li>`;
    }).join('') + `<li><span class="ls-dot on">${ic('plus')}</span><span class="ls-jt"><span class="ls-jl"><b>Listed on the shelf</b></span><small>${dm(LISTED)}</small></span></li>`;

    return { head, cal, weeks, journey, listed: dm(LISTED) };
  }

  if (typeof document === 'undefined') { module.exports = build; return; }
  const root = document.querySelector('[data-ls]');
  if (!root) return;
  const p = build(new Date());
  for (const k of ['head', 'cal', 'weeks', 'journey', 'listed']) { const el = root.querySelector(`[data-ls-${k}]`); if (el) el.innerHTML = p[k]; }
})();
