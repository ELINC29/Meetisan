// LOT 3 — Mission 007 — Géolocalisation avec dégradation gracieuse
// expo-location peut être absent ou refusé : l'app ne plante jamais.

import { useState, useEffect, useCallback, useRef } from "react";
import { Platform } from "react-native";

export type LocationPermissionStatus =
  | "undetermined"
  | "granted"
  | "denied"
  | "restricted"
  | "unavailable";

export interface UserLocation {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
}

export interface LocationState {
  location: UserLocation | null;
  permissionStatus: LocationPermissionStatus;
  isLoading: boolean;
  error: string | null;
  // La localisation GPS n'est pas disponible (simulateur, refus, etc.)
  isFallback: boolean;
}

export interface UseLocationOptions {
  // Demander automatiquement la permission au montage
  requestOnMount?: boolean;
  // Mettre à jour la position en continu
  watchPosition?: boolean;
  // Précision cible
  accuracy?: "low" | "medium" | "high";
}

// Coordonnées du centre d'Abidjan (fallback si GPS indisponible)
const ABIDJAN_CENTER: UserLocation = {
  latitude: 5.3600,
  longitude: -4.0083,
  accuracy: null,
  timestamp: Date.now()
};

function getAccuracyConstant(level: "low" | "medium" | "high"): number {
  // Maps vers expo-location Accuracy enum values
  switch (level) {
    case "low":    return 3; // Accuracy.Low
    case "high":   return 6; // Accuracy.High
    default:       return 4; // Accuracy.Balanced
  }
}

export function useLocation(options: UseLocationOptions = {}): LocationState & {
  requestPermission: () => Promise<void>;
  refresh: () => Promise<void>;
} {
  const {
    requestOnMount = false,
    watchPosition = false,
    accuracy = "medium"
  } = options;

  const [state, setState] = useState<LocationState>({
    location: null,
    permissionStatus: "undetermined",
    isLoading: false,
    error: null,
    isFallback: false
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const watchSubscriptionRef = useRef<any>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (watchSubscriptionRef.current) {
        try {
          watchSubscriptionRef.current.remove();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  const requestPermission = useCallback(async () => {
    if (!mountedRef.current) return;

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    // Expo Web / simulateurs sans GPS → fallback immédiat
    if (Platform.OS === "web") {
      setState({
        location: ABIDJAN_CENTER,
        permissionStatus: "unavailable",
        isLoading: false,
        error: null,
        isFallback: true
      });
      return;
    }

    try {
      // Import dynamique pour éviter le crash si le module est absent
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Location = require("expo-location");

      const { status } = await Location.requestForegroundPermissionsAsync();

      if (!mountedRef.current) return;

      const permissionStatus: LocationPermissionStatus =
        status === "granted" ? "granted" :
        status === "denied"  ? "denied"  :
        "restricted";

      if (status !== "granted") {
        setState({
          location: ABIDJAN_CENTER,
          permissionStatus,
          isLoading: false,
          error: null,
          isFallback: true
        });
        return;
      }

      // Permission accordée : obtenir la position
      const position = await Location.getCurrentPositionAsync({
        accuracy: getAccuracyConstant(accuracy)
      });

      if (!mountedRef.current) return;

      const userLocation: UserLocation = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy ?? null,
        timestamp: position.timestamp
      };

      setState({
        location: userLocation,
        permissionStatus: "granted",
        isLoading: false,
        error: null,
        isFallback: false
      });

      // Surveillance continue si demandée
      if (watchPosition) {
        if (watchSubscriptionRef.current) {
          watchSubscriptionRef.current.remove();
        }
        watchSubscriptionRef.current = await Location.watchPositionAsync(
          { accuracy: getAccuracyConstant(accuracy), timeInterval: 10000, distanceInterval: 50 },
          (pos: { coords: { latitude: number; longitude: number; accuracy: number | null }; timestamp: number }) => {
            if (!mountedRef.current) return;
            setState(prev => ({
              ...prev,
              location: {
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                accuracy: pos.coords.accuracy,
                timestamp: pos.timestamp
              }
            }));
          }
        );
      }

    } catch (err: unknown) {
      if (!mountedRef.current) return;
      const message = err instanceof Error ? err.message : "GPS indisponible";
      setState({
        location: ABIDJAN_CENTER,
        permissionStatus: "unavailable",
        isLoading: false,
        error: message,
        isFallback: true
      });
    }
  }, [accuracy, watchPosition]);

  const refresh = useCallback(async () => {
    if (state.permissionStatus === "granted") {
      await requestPermission();
    }
  }, [state.permissionStatus, requestPermission]);

  useEffect(() => {
    if (requestOnMount) {
      requestPermission();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { ...state, requestPermission, refresh };
}

// Utilitaire : calcule la distance entre deux points (Haversine) en km
export function distanceBetween(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
