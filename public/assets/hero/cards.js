/* Hero calendar cards: a rolling week around today (today is always the third column), so the picture never goes stale. */
(() => {
  const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
  const fmt = (d, o) => d.toLocaleDateString("en-GB", o);
  const days = document.querySelectorAll(".hx-day");
  days.forEach((el, i) => { const d = day(i - 2); el.innerHTML = fmt(d, { weekday: "narrow" }) + "<small>" + d.getDate() + "</small>"; el.classList.toggle("end", d.getDay() % 6 === 0); });
  const range = document.querySelector(".hx-range");
  if (range) { const a = day(-2), b = day(4); range.textContent = a.getDate() + (a.getMonth() === b.getMonth() ? "" : " " + fmt(a, { month: "short" })) + "–" + b.getDate() + " " + fmt(b, { month: "short" }); }
  [-2, 1, 4].forEach((n, i) => { const el = document.querySelectorAll(".hx-date")[i]; if (el) { const d = day(n); el.innerHTML = "<b>" + d.getDate() + "</b><i>" + fmt(d, { month: "short" }) + "</i>"; } });
  const notes = document.querySelectorAll(".hx-txt small");
  if (notes[2]) notes[2].textContent = "With Jo · from " + fmt(day(2), { weekday: "long" });
})();
