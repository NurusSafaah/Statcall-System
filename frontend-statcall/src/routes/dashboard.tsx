import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CalendarDays, Plus, MessageSquare, MapPin, Users } from "lucide-react";
import { toast } from "sonner"; // 🛠️ DITAMBAHKAN: Import toast agar tidak error

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Layanan Statistik" }] }),
  component: DashboardPage,
});

interface ReservationRow {
  id: string;
  department: string | null;
  reservation_date: string | null;
  metode: string | null;
  location: string | null;
  number_of_participants: number;
  status: string;
  created_at: string;
  services: { name: string; slug: string } | null;
}

const statusColor: Record<string, string> = {
  pending: "bg-warning/15 text-warning border-warning/30",
  process: "bg-accent text-accent-foreground border-accent",
  on_going: "bg-primary/15 text-primary border-primary/30",
  completed: "bg-success/15 text-success border-success/30",
};

const statusLabel: Record<string, string> = {
  pending: "Menunggu", process: "Diproses", on_going: "Berlangsung", completed: "Selesai",
};

function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { isAnyAdmin, isOperator, loading: roleLoading } = useRole();
  const navigate = useNavigate();
  
  const [rows, setRows] = useState<ReservationRow[]>([]);
  const [fetching, setFetching] = useState(true);

  // 🛠️ HANYA ADA 1 USE-EFFECT SEKARANG (Murni Laravel API)
  useEffect(() => {
    if (!user || isAnyAdmin || isOperator) return;

    const fetchReservations = async () => {
      try {
        // Kita tambahkan parameter user_id di URL agar Laravel tahu data siapa yang diambil
        const response = await fetch(`http://localhost:8000/api/reservations?user_id=${user.id}`, {
          headers: {
            'Accept': 'application/json',
            // 'Authorization': `Bearer ${user.token}` // Buka komentar ini jika Anda mewajibkan token Bearer
          }
        });
        
        if (!response.ok) {
          throw new Error("Gagal mengambil data dari server");
        }

        const data = await response.json();
        
        // Pastikan format dari Laravel berbentuk array
        setRows(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Error fetching data:", error);
        toast.error("Gagal memuat reservasi");
      } finally {
        setFetching(false);
      }
    };

    fetchReservations();
  }, [user, isAnyAdmin, isOperator]);

  if (authLoading || roleLoading || isAnyAdmin || isOperator) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <SiteHeader />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground animate-pulse">
          Mengarahkan ke ruang kerja Anda...
        </div>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <main className="container mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 flex-1">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Reservasi Saya</h1>
            <p className="text-sm text-muted-foreground">Pantau status reservasi & ikuti sesi konsultasi.</p>
          </div>
          <Button asChild><Link to="/services"><Plus className="mr-2 h-4 w-4" />Reservasi Baru</Link></Button>
        </div>

        {fetching ? (
          <div className="text-center text-muted-foreground py-12">Memuat data...</div>
        ) : rows.length === 0 ? (
          <Card className="border-dashed border-border p-12 text-center">
            <p className="text-muted-foreground">Belum ada reservasi.</p>
            <Button asChild className="mt-4"><Link to="/services">Buat Reservasi Pertama</Link></Button>
          </Card>
        ) : (
          <div className="grid gap-4">
            {rows.map((r) => (
              <Card key={r.id} className="border-border p-5 transition-all hover:shadow-(--shadow-card]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Pastikan relasi tabel 'services' di Laravel mereturn nama */}
                      <h3 className="text-lg font-semibold text-foreground">{r.services?.name ?? "Layanan"}</h3>
                      <Badge variant="outline" className={statusColor[r.status]}>{statusLabel[r.status]}</Badge>
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">{r.department}</p>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      {r.reservation_date && (
                        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{new Date(r.reservation_date).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</span>
                      )}
                      <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{r.metode === "online" ? "Online" : "Offline"}{r.location ? ` · ${r.location}` : ""}</span>
                      <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />{r.number_of_participants} peserta</span>
                    </div>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/reservation/detail/$id" params={{ id: r.id }}>
                      <MessageSquare className="mr-2 h-4 w-4" />Detail
                    </Link>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}