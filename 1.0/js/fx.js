// Subtle interactive effects shared by both pages. Pure decoration: pages work fully without it.
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Torch: a soft light follows the pointer (mouse/trackpad only). CSS reads --mx/--my.
if (!reduce && matchMedia("(pointer: fine)").matches) {
  document.body.classList.add("torch");
  addEventListener("pointermove", (e) => {
    document.body.style.setProperty("--mx", `${e.clientX}px`);
    document.body.style.setProperty("--my", `${e.clientY}px`);
  }, { passive: true });
}

// Cards light up where the pointer is. CSS reads --cx/--cy.
addEventListener("pointermove", (e) => {
  const card = e.target.closest?.(".card");
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty("--cx", `${e.clientX - r.left}px`);
  card.style.setProperty("--cy", `${e.clientY - r.top}px`);
}, { passive: true });

// Reveal blocks once as they scroll into view. Runs after main.js has rendered the content.
if (!reduce && "IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }), { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".head, .card, .thread li, .stats li, .gallery figure, .proof figure, .wide-photo, .faq details, .org-band")
    .forEach((el) => { el.classList.add("reveal"); io.observe(el); });

  const numberFormat = new Intl.NumberFormat("en-IN");
  const counters = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const stat = entry.target;
      counters.unobserve(stat);
      const label = stat.textContent;
      const digits = label.match(/[\d,]+/);
      if (!digits) continue;
      const total = Number(digits[0].replaceAll(",", ""));
      const start = performance.now();
      function tick(now) {
        const progress = Math.min(1, Math.max(0, (now - start) / 1100));
        const value = Math.round(total * (1 - (1 - progress) ** 3));
        stat.textContent = label.replace(digits[0], numberFormat.format(value));
        if (progress < 1) requestAnimationFrame(tick);
      }
      tick(start);
    }
  });
  document.querySelectorAll(".stats strong").forEach(stat => counters.observe(stat));
}
