import { useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "../hooks/useAuth";

// Redirige silencieusement selon l'état d'authentification et le rôle.
// Note : ces gardes sont une couche UX. La sécurité réelle repose sur les politiques RLS Supabase.
export default function NavigationGuard() {
  const { isAuthenticated, role, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const firstSegment = segments[0] as string | undefined;

    const inAuthRoute = firstSegment === "auth";
    const inPublicRoute =
      firstSegment === undefined ||
      firstSegment === "index" ||
      firstSegment === "onboarding" ||
      firstSegment === "artisan"; // profil public artisan — accessible sans auth
    const inClientRoute = firstSegment === "(tabs)";
    const inArtisanRoute = firstSegment === "(artisan)";

    // Utilisateur non authentifié tentant d'accéder à une route protégée
    if (!isAuthenticated && !inPublicRoute && !inAuthRoute) {
      router.replace("/onboarding");
      return;
    }

    // Client tentant d'accéder à l'espace artisan
    if (isAuthenticated && role === "client" && inArtisanRoute) {
      router.replace("/(tabs)/home");
      return;
    }

    // Artisan tentant d'accéder à l'espace client
    if (isAuthenticated && role === "artisan" && inClientRoute) {
      router.replace("/(artisan)/dashboard");
      return;
    }

    // Artisan tentant d'accéder à une route réservée aux clients
    if (
      isAuthenticated &&
      role === "artisan" &&
      (firstSegment === "booking" || firstSegment === "chat")
    ) {
      router.replace("/(artisan)/dashboard");
      return;
    }

    // Utilisateur authentifié sur une page publique → rediriger vers son espace
    if (isAuthenticated && inPublicRoute && role) {
      if (role === "artisan") {
        router.replace("/(artisan)/dashboard");
      } else {
        router.replace("/(tabs)/home");
      }
    }
  }, [isAuthenticated, role, isLoading, segments, router]);

  return null;
}
