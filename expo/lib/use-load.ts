import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

export interface Loaded<T> {
  data: T | null;
  /** Primeira leitura ainda a decorrer. */
  loading: boolean;
  /** A leitura falhou e não há dados para mostrar. */
  failed: boolean;
  refreshing: boolean;
  reload: () => Promise<void>;
  refresh: () => Promise<void>;
  setData: (next: T | null) => void;
}

/** Lê dados do servidor ao abrir o ecrã e sempre que ele volta a ficar à frente. */
export function useLoad<T>(read: () => Promise<T>): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const readRef = useRef(read);
  readRef.current = read;
  const run = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++run.current;
    try {
      const next = await readRef.current();
      if (mine !== run.current) return;
      setData(next);
      setFailed(false);
    } catch {
      if (mine !== run.current) return;
      setFailed(true);
    } finally {
      if (mine === run.current) setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { data, loading, failed: failed && data === null, refreshing, reload, refresh, setData };
}
