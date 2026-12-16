import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Me, Subscription } from "../lib/types";
import { useAsyncData } from "./useAsyncData";

/**
 * Loads the signed-in user and owns their settings.
 * `updateSubscription` shows the change immediately, saves it, then bumps `feedVersion`
 * so the job list knows it should reload with the new filters.
 */
export function useMe() {
  const { data: me, error: loadError, reload } = useAsyncData<Me>(api.getMe, []);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [feedVersion, setFeedVersion] = useState(0);

  useEffect(() => { if (me) setSubscription(me.subscription); }, [me]);

  const bumpFeedVersion = useCallback(() => setFeedVersion((version) => version + 1), []);

  const updateSubscription = useCallback(async (patch: Partial<Subscription>) => {
    setSubscription((current) => (current ? { ...current, ...patch } : current));
    try {
      setSubscription(await api.updateSubscription(patch));
      setSaveError(null);
      bumpFeedVersion();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save your settings.");
      reload(); // go back to what the server really has
    }
  }, [bumpFeedVersion, reload]);

  return { isAdmin: me?.isAdmin ?? false, subscription, updateSubscription, feedVersion, bumpFeedVersion, error: loadError ?? saveError };
}
