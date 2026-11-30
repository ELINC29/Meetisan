import { useState, useCallback } from "react";

export function usePagination(initialPageSize = 20) {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(initialPageSize);

  const goToPage = useCallback((p: number) => setPage(p), []);
  const nextPage = useCallback(() => setPage((p) => p + 1), []);
  const prevPage = useCallback(() => setPage((p) => Math.max(1, p - 1)), []);
  const reset = useCallback(() => setPage(1), []);

  const range = { from: (page - 1) * pageSize, to: page * pageSize - 1 };

  return { page, pageSize, range, goToPage, nextPage, prevPage, reset };
}
