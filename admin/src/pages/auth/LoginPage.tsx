import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminContext } from "@/contexts/AdminContext";
import { Button } from "@/components/ui/Button";

export function LoginPage() {
  const { signIn, isAuthenticated } = useAdminContext();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (isAuthenticated) {
    navigate("/dashboard");
    return null;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    const { error: err } = await signIn(email, password);
    setIsLoading(false);

    if (err) {
      setError("Identifiants invalides ou accès non autorisé.");
      return;
    }

    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-orange-500 rounded-xl flex items-center justify-center text-2xl">👷</div>
            <div className="text-left">
              <div className="text-xl font-black text-white">MEETISAN</div>
              <div className="text-sm text-orange-400 font-semibold tracking-wider">ADMIN CENTER</div>
            </div>
          </div>
          <p className="text-gray-400 text-sm">Accès réservé aux administrateurs</p>
        </div>

        {/* Form */}
        <div className="bg-white rounded-2xl p-8 shadow-xl">
          <h1 className="text-xl font-bold text-gray-900 mb-6">Connexion</h1>

          {error && (
            <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Adresse email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@meetisan.ci"
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Mot de passe
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
              />
            </div>

            <Button type="submit" isLoading={isLoading} className="w-full py-3">
              Se connecter
            </Button>
          </form>

          <p className="mt-6 text-xs text-gray-500 text-center">
            🛡️ Accès sécurisé — MEEKY'S TECH
          </p>
        </div>
      </div>
    </div>
  );
}
