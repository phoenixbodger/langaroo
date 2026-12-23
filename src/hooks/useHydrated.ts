"use client";

import { useEffect, useState } from "react";

/**
 * Returns false on the server and during the first client render, then true.
 * Use it to guard UI that depends on persisted (localStorage) state so that
 * server-rendered HTML and the first client render match.
 */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return hydrated;
}
