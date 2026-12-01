import { useMemo, useState } from "react";

export type SortDirection = "asc" | "desc";

export function useSort<T>(
  items: T[],
  getters: Record<string, (item: T) => string | number>,
  initialKey = "",
) {
  const [sort, setSort] = useState<{ key: string; direction: SortDirection }>({
    key: initialKey,
    direction: "asc",
  });

  const sorted = useMemo(() => {
    if (!sort.key || !getters[sort.key]) return items;
    const get = getters[sort.key];
    return [...items].sort((a, b) => {
      const left = get(a);
      const right = get(b);
      const comparison =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right));
      return sort.direction === "asc" ? comparison : -comparison;
    });
  }, [items, sort, getters]);

  function toggle(key: string) {
    setSort((current) => ({
      key,
      direction:
        current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  }

  return { sorted, sort, toggle };
}
