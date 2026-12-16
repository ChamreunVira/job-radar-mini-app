import { useEffect, useState } from "react";

interface AsyncState<T> {
  data: T | null;
  error: string | null;
  isLoading: boolean;
}

/** Loads data when the component appears and again whenever `dependencies` change. */
export function useAsyncData<T>(load: () => Promise<T>, dependencies: unknown[]) {
  const [state, setState] = useState<AsyncState<T>>({ data: null, error: null, isLoading: true });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let isCancelled = false; // ignore answers that arrive after the component moved on
    setState((previous) => ({ ...previous, error: null, isLoading: true }));

    load()
      .then((data) => !isCancelled && setState({ data, error: null, isLoading: false }))
      .catch((error: unknown) => !isCancelled && setState((previous) => ({ ...previous, error: error instanceof Error ? error.message : String(error), isLoading: false })));

    return () => { isCancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencies, reloadCount]);

  return { ...state, reload: () => setReloadCount((count) => count + 1) };
}
