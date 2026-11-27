import { createFileRoute, useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { AdminLayout } from "@/components/AdminLayout";
import { toast } from "sonner";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Panel Admin — Layanan Statistik" }] }),
  component: AdminGuard,
});

function AdminGuard() {
  const { user, loading: authLoading } = useAuth();
  const { role, isAnyAdmin, isOperator, loading: roleLoading } = useRole();
  const navigate = useNavigate();
  const location = useLocation();

  const [dbPhone, setDbPhone] = useState<string | null>(null);
  const [checkingDb, setCheckingDb] = useState(true);

  useEffect(() => {
    const checkProfileInDatabase = async () => {
      if (!user) {
        setCheckingDb(false);
        return;
      }

      try {
        const response = await fetch(`http://localhost:8000/api/users/${user.id}`, { headers: { 'Accept': 'application/json' }});
        if (!response.ok) throw new Error("Gagal verifikasi HP");
        const data = await response.json();
        setDbPhone(data?.phone || null);
      } catch (err) {
        console.error("Gagal verifikasi HP di DB:", err);
      } finally {
        setCheckingDb(false);
      }
    };

    if (!authLoading && user) {
      checkProfileInDatabase();
    } else if (!authLoading && !user) {
      setCheckingDb(false);
    }
  }, [user, authLoading]);

  useEffect(() => {
    if (authLoading || roleLoading || checkingDb) return;
    
    if (role === null) {
      navigate({ to: "/auth" });
      return;
    } 
    
    if (!isAnyAdmin && !isOperator) {
      toast.error("Akses ditolak. Halaman ini khusus Admin dan Operator.");
      navigate({ to: "/dashboard" });
      return;
    }

    const isProfilePage = location.pathname === "/admin/profile";
    const hasNoPhone = !dbPhone || dbPhone.trim() === "";

    if (hasNoPhone && !isProfilePage) {
      toast.error("Profil Tidak Lengkap", {
        description: "Sebagai Admin/Operator, Anda wajib mengisi nomor WhatsApp di profil Admin sebelum dapat mengakses fitur panel.",
        duration: 5000,
      });
      navigate({ to: "/admin/profile" });
    }
  }, [role, isAnyAdmin, isOperator, authLoading, roleLoading, checkingDb, dbPhone, navigate, location.pathname]);

  if (authLoading || roleLoading || checkingDb) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <span>Memverifikasi akses Admin...</span>
        </div>
      </div>
    );
  }

  if (!isAnyAdmin && !isOperator) return null;

  const isProfileIncomplete = !dbPhone || dbPhone.trim() === "";

  return <AdminLayout isLocked={isProfileIncomplete} />;
}