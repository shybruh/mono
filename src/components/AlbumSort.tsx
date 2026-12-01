import { useSyncExternalStore } from "react";
import { ArrowDownWideNarrow, ArrowUpNarrowWide } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const SORTS = {
  artist: "Artist",
  album: "Album",
  songs: "Songs",
  year: "Year",
  length: "Length",
  added: "Date modified",
} as const;
export type Sort = keyof typeof SORTS;
export interface AlbumSortState {
  by: Sort;
  desc: boolean;
}

// Sorts whose natural order is largest first.
const DESC_FIRST = new Set<Sort>(["songs", "year", "length", "added"]);
const KEY = "mono:albumSort";

function load(): AlbumSortState {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && v.by in SORTS) return { by: v.by, desc: !!v.desc };
  } catch {}
  return { by: "artist", desc: false };
}

let state = load();
const listeners = new Set<() => void>();

function setSort(next: AlbumSortState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  listeners.forEach((l) => l());
}

/** The album grid's sort, shared by the grid and its controls, remembered per device. */
export function useAlbumSort(): AlbumSortState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}

export function AlbumSort() {
  const sort = useAlbumSort();
  return (
    <div className="flex items-center gap-0.5">
      <Select value={sort.by} onValueChange={(v) => setSort({ by: v as Sort, desc: DESC_FIRST.has(v as Sort) })}>
        <SelectTrigger size="sm" aria-label="Sort albums by" className="h-7 w-36 text-[12px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(SORTS) as Sort[]).map((k) => (
            <SelectItem key={k} value={k}>
              {SORTS[k]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <button
        aria-label={sort.desc ? "Descending" : "Ascending"}
        title={sort.desc ? "Descending" : "Ascending"}
        onClick={() => setSort({ ...sort, desc: !sort.desc })}
        className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-4"
      >
        {sort.desc ? <ArrowDownWideNarrow /> : <ArrowUpNarrowWide />}
      </button>
    </div>
  );
}
