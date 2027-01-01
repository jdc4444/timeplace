// Keep references with their page so they disappear when navigation replaces it.
export function sourceNote(...nodes) {
  const note = document.createElement("template");
  note.className = "context-credit";
  note.content.append(...nodes);
  return note;
}

export function refreshSources(panel) {
  panel.querySelector(".current-credits")?.remove();
  const list = document.createElement("div");
  list.className = "current-credits";
  for (const note of document.querySelectorAll("#festival-info .context-credit")) {
    const row = document.createElement("div");
    row.className = "fi-date";
    row.append(note.content.cloneNode(true));
    if (row.textContent.trim()) list.append(row);
  }
  if (list.childElementCount) panel.prepend(list);
}
