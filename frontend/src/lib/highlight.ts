export type HlColor = "yellow" | "green" | "pink";

function textNodesIn(range: Range): Text[] {
  const root = range.commonAncestorContainer.nodeType === 3
    ? range.commonAncestorContainer.parentNode!
    : range.commonAncestorContainer;
  const out: Text[] = [];
  if (root.nodeType === 3) { out.push(root as Text); return out; }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n: Node | null;
  while ((n = walker.nextNode())) {
    if (range.intersectsNode(n) && (n.textContent ?? "").length > 0) out.push(n as Text);
  }
  return out;
}

export function applyHighlight(range: Range, color: HlColor) {
  const nodes = textNodesIn(range);
  for (const node of nodes) {
    let start = 0;
    let end = node.length;
    if (node === range.startContainer) start = range.startOffset;
    if (node === range.endContainer) end = range.endOffset;
    if (end <= start) continue;
    let target = node;
    if (end < target.length) target.splitText(end);
    if (start > 0) target = target.splitText(start);
    if (!target.textContent?.trim()) continue;
    const parent = target.parentElement;
    if (parent && parent.tagName === "MARK") { parent.className = `hl-${color}`; continue; }
    const mark = document.createElement("mark");
    mark.className = `hl-${color}`;
    target.parentNode?.insertBefore(mark, target);
    mark.appendChild(target);
  }
}

export function clearHighlight(root: HTMLElement, range?: Range | null) {
  root.querySelectorAll("mark").forEach((m) => {
    if (range && !range.intersectsNode(m)) return;
    const p = m.parentNode;
    if (!p) return;
    while (m.firstChild) p.insertBefore(m.firstChild, m);
    p.removeChild(m);
  });
  root.normalize();
}
