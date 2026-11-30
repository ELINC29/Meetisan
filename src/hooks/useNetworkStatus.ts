import { useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus } from "react-native";
import { NetworkProbeResult, probeNetwork } from "../lib/networkProbe";

const RECHECK_OFFLINE_MS = 15_000;
const RECHECK_ONLINE_MS = 60_000;
// Nombre de sondes consécutives en échec avant de passer hors-ligne (anti-scintillement)
const MIN_FAILURES_BEFORE_OFFLINE = 2;

export function useNetworkStatus() {
  const [isConnected, setIsConnected] = useState(true);
  const [isSupabaseReachable, setIsSupabaseReachable] = useState(true);

  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const probingRef = useRef(false);
  const failuresRef = useRef(0);
  const ctrlRef = useRef<AbortController | null>(null);

  // Ref stable pour les callbacks setTimeout (évite les closures périmées)
  const runProbeRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    const clearTimer = () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const abortCurrent = () => {
      if (ctrlRef.current) {
        ctrlRef.current.abort();
        ctrlRef.current = null;
      }
      probingRef.current = false;
    };

    const runProbe = async () => {
      // Un seul probe à la fois
      if (probingRef.current) return;
      abortCurrent();

      const ctrl = new AbortController();
      ctrlRef.current = ctrl;
      probingRef.current = true;

      let result: NetworkProbeResult = { isConnected: false, isSupabaseReachable: false };
      try {
        result = await probeNetwork(ctrl.signal);
      } catch {
        // probeNetwork ne jette pas, mais sécurité supplémentaire
      } finally {
        probingRef.current = false;
      }

      if (result.isConnected) {
        failuresRef.current = 0;
        setIsConnected(true);
        setIsSupabaseReachable(result.isSupabaseReachable);
      } else {
        failuresRef.current += 1;
        // Anti-scintillement : n'affiche hors-ligne qu'après N échecs consécutifs
        if (failuresRef.current >= MIN_FAILURES_BEFORE_OFFLINE) {
          setIsConnected(false);
          setIsSupabaseReachable(false);
        }
      }

      clearTimer();
      timerRef.current = setTimeout(
        () => runProbeRef.current(),
        result.isConnected ? RECHECK_ONLINE_MS : RECHECK_OFFLINE_MS
      );
    };

    runProbeRef.current = runProbe;
    runProbe();

    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        const wasBackground = /inactive|background/.test(appStateRef.current);
        const goingBackground = /inactive|background/.test(nextState);

        if (goingBackground && !wasBackground) {
          // Arrêt des vérifications en arrière-plan
          clearTimer();
          abortCurrent();
        } else if (!goingBackground && wasBackground) {
          // Reprise immédiate au retour au premier plan
          runProbeRef.current();
        }

        appStateRef.current = nextState;
      }
    );

    return () => {
      subscription.remove();
      clearTimer();
      abortCurrent();
    };
  }, []);

  return { isConnected, isSupabaseReachable };
}
