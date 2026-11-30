export type NetworkProbeResult = {
  isConnected: boolean;
  isSupabaseReachable: boolean;
};

export const PROBE_TIMEOUT_MS = 5_000;

/**
 * Probe réseau :
 * - Toute réponse HTTP (y compris 4xx) = internet fonctionnel
 * - 5xx de Supabase = internet OK, Supabase indisponible
 * - TypeError / AbortError = pas de connectivité réseau
 * - Les 401, 403, 500 ne sont PAS interprétés comme une absence de connexion
 */
export async function probeNetwork(signal?: AbortSignal): Promise<NetworkProbeResult> {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const url = supabaseUrl ? `${supabaseUrl}/health` : "https://1.1.1.1";

  try {
    const response = await fetch(url, { method: "HEAD", signal });
    // Toute réponse HTTP = internet fonctionnel
    const isSupabaseReachable = supabaseUrl ? response.status < 500 : true;
    return { isConnected: true, isSupabaseReachable };
  } catch (err: unknown) {
    const name = (err as Error | undefined)?.name;
    if (name === "AbortError" || err instanceof TypeError) {
      // Erreur réseau = hors ligne
      return { isConnected: false, isSupabaseReachable: false };
    }
    // Autre erreur (SSL, certificat…) = internet ok, service indisponible
    return { isConnected: true, isSupabaseReachable: false };
  }
}
