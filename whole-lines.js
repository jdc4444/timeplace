// A list that scrolls ends on a whole line: what would be cut through the middle waits below the edge.

// The lines and small marks that cross height y, as their tops. Pictures may be cut; words may not.
function crossing(node, y, tops) {
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      if (!child.data.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(child);
      for (const r of range.getClientRects()) if (r.top < y - 0.5 && r.bottom > y + 0.5) tops.push(r.top);
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const r = child.getBoundingClientRect();
      if (r.height && r.top < y && r.bottom > y && !child.matches("img, picture, video, canvas, svg, input, .sw-preview")) crossing(child, y, tops);
    }
  }
}

export function wholeLines(box) {
  let queued = 0;
  const fit = () => {
    queued = 0;
    const edge = box.getBoundingClientRect().bottom;
    let y = edge;
    // Nothing is cut at the end of the list, or where the list runs off the screen.
    if (box.scrollHeight - box.clientHeight - box.scrollTop > 1 && edge < innerHeight - 1) {
      for (let tops = []; ; tops = []) {
        crossing(box, y, tops);
        if (!tops.length) break;
        y = Math.min(...tops); // the line beside it may start higher
      }
    }
    const cut = y < edge ? `inset(0 0 ${Math.ceil(edge - y)}px 0)` : "";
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
