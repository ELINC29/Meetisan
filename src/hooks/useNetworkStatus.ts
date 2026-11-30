import { useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus } from "react-native";

const PROBE_TIMEOUT_MS = 5000;
const RECHECK_OFFLINE_MS = 15_000;
const RECHECK_ONLINE_MS = 60_000;

async function checkConnectivity(): Promise<boolean> {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL
    ? `${process.env.EXPO_PUBLIC_SUPABASE_URL}/health`
    : "https://www.google.com";

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS);
    await fetch(url, { method: "HEAD", signal: ctrl.signal });
    clearTimeout(timer);
    return true;
  } catch {
    return false;
  }
}

export function useNetworkStatus() {
  const [isConnected, setIsConnected] = useState(true);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const probe = async () => {
    const online = await checkConnectivity();
    setIsConnected(online);
    return online;
  };

  const scheduleNextCheck = (online: boolean) => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(async () => {
      const result = await probe();
      scheduleNextCheck(result);
    }, online ? RECHECK_ONLINE_MS : RECHECK_OFFLINE_MS);
  };

  useEffect(() => {
    probe().then(scheduleNextCheck);

    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        const wasBackground = appStateRef.current.match(/inactive|background/);
        if (wasBackground && nextState === "active") {
          probe().then(scheduleNextCheck);
        }
        appStateRef.current = nextState;
      }
    );

    return () => {
      subscription.remove();
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return { isConnected };
}
