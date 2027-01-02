// Words that scroll begin and end on a whole line: a line that an edge would cut through waits until all of it fits.

// The lines that cross height y, menus, fields and the round pictures in Preferences among them. Other pictures may be cut; words may not.
function crossing(node, y, lines) {
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      if (!child.data.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(child);
      for (const r of range.getClientRects()) if (r.top < y - 0.5 && r.bottom > y + 0.5) lines.push(r);
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const r = child.getBoundingClientRect();
      if (!r.height || r.top >= y - 0.5 || r.bottom <= y + 0.5) continue;
      if (child.matches("select, input, textarea, .me-face")) lines.push(r);
      else if (!child.matches("img, picture, video, canvas, svg, .sw-preview")) crossing(child, y, lines);
    }
  }
}

export function wholeLines(box) {
  let queued = 0;
  const fit = () => {
    queued = 0;
    const { top, bottom } = box.getBoundingClientRect();
    // From an edge to the nearest height that cuts no line. The line beside one may start higher or end lower, so look again there.
    const clear = (y, next) => { for (let lines = []; ; lines = []) { crossing(box, y, lines); if (!lines.length) return y; y = next(lines); } };
    // Nothing is cut at the start or the end, or where the list runs off the screen.
    const from = box.scrollTop > 1 && top > 1 ? clear(top, (lines) => Math.max(...lines.map((r) => r.bottom))) : top;
    const to = box.scrollHeight - box.clientHeight - box.scrollTop > 1 && bottom < innerHeight - 1 ? clear(bottom, (lines) => Math.min(...lines.map((r) => r.top))) : bottom;
    const cut = from < to && (from > top || to < bottom) ? `inset(${Math.ceil(from - top)}px 0 ${Math.ceil(bottom - to)}px 0)` : "";
    if (box.style.clipPath !== cut) box.style.clipPath = cut;
  };
  const soon = () => { queued ||= requestAnimationFrame(fit); };
  box.addEventListener("scroll", soon, { passive: true });
  addEventListener("resize", soon);
  // Its parts are added later, and their styles and type can arrive later still.
  const size = new ResizeObserver(soon), watch = () => { for (const e of box.children) size.observe(e); };
  new MutationObserver(() => { watch(); soon(); }).observe(box, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "style", "hidden", "aria-expanded"] });
  size.observe(box);
  watch();
  document.fonts?.addEventListener("loadingdone", soon);
}
