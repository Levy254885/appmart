export type Block = { type: "h2"; text: string } | { type: "ul"; items: string[] } | { type: "p"; lines: string[] };

/**
 * Tiny, safe text format for policy pages: "## Heading", "- list item", blank line between paragraphs.
 * It produces data, never HTML, so page text cannot inject markup.
 */
export function parseBlocks(body: string): Block[] {
  const out: Block[] = [];
  for (const chunk of body.replace(/\r/g, "").split(/\n{2,}/)) {
    const lines = chunk.split("\n").map((l) => l.trimEnd()).filter((l) => l.trim() !== "");
    let i = 0;
    while (i < lines.length) {
      const l = lines[i]!;
      if (l.startsWith("## ")) { out.push({ type: "h2", text: l.slice(3).trim() }); i++; continue; }
      if (l.startsWith("- ")) {
        const items: string[] = [];
        while (i < lines.length && lines[i]!.startsWith("- ")) { items.push(lines[i]!.slice(2).trim()); i++; }
        out.push({ type: "ul", items });
        continue;
      }
      const para: string[] = [];
      while (i < lines.length && !lines[i]!.startsWith("## ") && !lines[i]!.startsWith("- ")) { para.push(lines[i]!.trim()); i++; }
      out.push({ type: "p", lines: para });
    }
  }
  return out;
}
