import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface NoteMeta {
  id: string; path: string; title: string; folder: string; summary: string;
  tags: string[]; people: string[]; event: string; follow_ups: string[]; created: string;
}
export type NewNote = Omit<NoteMeta, "id" | "path" | "created"> & { text: string };

const slug = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);

export class Notes {
  private root: string;
  constructor(root = fileURLToPath(new URL("../notes", import.meta.url))) {
    this.root = root;
    mkdirSync(root, { recursive: true });
  }
  private get indexFile() { return path.join(this.root, "_index.json"); }
  list(): NoteMeta[] {
    return existsSync(this.indexFile) ? JSON.parse(readFileSync(this.indexFile, "utf8")) : [];
  }
  save(n: NewNote, now: string): NoteMeta {
    // Every folder segment is slugged, so a note can never land outside the notes folder.
    const folder = n.folder.split("/").map(slug).filter(Boolean).slice(0, 2).join("/") || "inbox";
    const index = this.list();
    const base = `${now.slice(0, 10)}-${slug(n.title) || "note"}`;
    let id = base;
    for (let i = 2; index.some((x) => x.id === id); i++) id = `${base}-${i}`;
    const { text, ...rest } = n;
    const meta: NoteMeta = { ...rest, folder, id, path: `${folder}/${id}.md`, created: now };
    const front = (["id", "title", "folder", "summary", "tags", "people", "event", "created", "follow_ups"] as const)
      .map((k) => `${k}: ${JSON.stringify(meta[k])}`).join("\n");
    mkdirSync(path.join(this.root, folder), { recursive: true });
    writeFileSync(path.join(this.root, meta.path), `---\n${front}\n---\n${text}\n`);
    writeFileSync(this.indexFile, JSON.stringify([meta, ...index], null, 2));
    return meta;
  }
  read(id: string): (NoteMeta & { text: string }) | null {
    const meta = this.list().find((n) => n.id === id);
    if (!meta) return null;
    const raw = readFileSync(path.join(this.root, meta.path), "utf8");
    return { ...meta, text: raw.replace(/^---\n[\s\S]*?\n---\n/, "").trimEnd() };
  }
  /** Keyword search over the files, best match first. No model call. */
  grep(keywords: string[]): (NoteMeta & { text: string })[] {
    const terms = keywords.map((k) => k.trim().toLowerCase()).filter((k) => k.length > 1);
    return this.list()
      .map((m) => {
        const n = this.read(m.id)!;
        const hay = [n.title, n.summary, n.event, n.folder, ...n.tags, ...n.people, n.text].join(" ").toLowerCase();
        return { n, score: terms.filter((t) => hay.includes(t)).length };
      })
      .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 5).map((x) => x.n);
  }
}
