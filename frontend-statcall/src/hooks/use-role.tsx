import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";

export type AppRole = string | null;

export function useRole() {
  // PERBAIKAN: Menambahkan `|| {}` dan default value agar tidak crash saat SSR / context belum siap
  const { user = null, loading: authLoading = true } = useAuth() || {};

  const [role, setRole] = useState<AppRole>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setRole(null);
      setLoading(false);
      return;
    }

    // Ambil level_akses terbaru dari data user Laravel (mendukung properti langsung maupun user_roles)
    // @ts-ignore - Mengabaikan sementara jika TS belum mengenali properti level_akses
    const currentRole = user.level_akses || user?.user_roles?.[0]?.role || "user";

    setRole(currentRole);
    setLoading(false);
  }, [user, authLoading]);

  return {
    role,
    loading: loading || authLoading,

    // --- PENGECEKAN ADMIN ---
    isSuperAdmin: role === "super_admin",
    isServiceAdmin: role?.startsWith("admin_") ?? false,
    isAnyAdmin: role === "super_admin" || (role?.startsWith("admin_") ?? false),
    isOperator: role === "operator",
    // @ts-ignore
    serviceId: user?.service_id || null,
  };
}