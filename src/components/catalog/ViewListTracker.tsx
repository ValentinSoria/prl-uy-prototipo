"use client";

import { useEffect } from "react";
import { track } from "@/lib/client/analytics";

export function ViewListTracker({ listName, ids, q }: { listName: string; ids: string[]; q?: string }) {
  const key = ids.join(",");
  useEffect(() => {
    track("view_item_list", { item_list_name: listName, items: key.split(",").filter(Boolean).map((id, index) => ({ item_id: id, index })) });
    if (q) track("search", { search_term: q });
  }, [listName, key, q]);
  return null;
}
