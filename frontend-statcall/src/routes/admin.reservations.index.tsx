import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { CalendarDays, Search, Users, MapPin, Database, BookOpen, Headset, LayoutGrid } from "lucide-react";

export const Route = createFileRoute("/admin/reservations/")({
  head: () => ({ meta: [{ title: "Reservasi — Panel BPS" }] }),
  component: AdminReservations,
});

interface Row {
  id: string; status: string; department: string | null; metode: string | null;
  location: string | null; reservation_date: string | null; created_at: string;
  number_of_participants: number;
  services: { name: string; slug: string; form_schema: any } | null;
  profiles?: { name: string | null; email: string | null } | null;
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

function AdminReservations() {
  const { user } = useAuth();
  const { role, isSuperAdmin, isOperator, loading: roleLoading } = useRole();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>("all");
  
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [dynamicTitle, setDynamicTitle] = useState("Semua Reservasi");
  
  const [servicesList, setServicesList] = useState<{name: string, slug: string}[]>([]);

  // 1. FETCH DAFTAR LAYANAN UNTUK FILTER (API Laravel)
  useEffect(() => {
    const fetchServices = async () => {
      if (isSuperAdmin) {
        try {
          const response = await fetch("http://localhost:8000/api/services", {
            headers: { 'Accept': 'application/json' }
          });
          if (response.ok) {
            const data = await response.json();
            setServicesList(data);
          }
        } catch (error) {
          console.error("Gagal menarik filter layanan", error);
        }
      }
    };
    fetchServices();
  }, [isSuperAdmin]);

  // 2. FETCH DAFTAR RESERVASI (API Laravel)
  useEffect(() => {
    const load = async () => {
      if (roleLoading || !user) return;
      setLoading(true);

      try {
        const url = new URL("http://localhost:8000/api/admin/reservations");
        
        // Meminta backend untuk mereturn status aktif saja
        url.searchParams.append("statuses", "pending,process,on_going");

        // Filter berdasar hak akses
        if (isOperator) {
          url.searchParams.append("operator_id", user.id);
        } else if (!isSuperAdmin && role?.startsWith("admin_")) {
          url.searchParams.append("service_slug", role.replace("admin_", ""));
        }

        const response = await fetch(url.toString(), {
          headers: { 'Accept': 'application/json' }
        });

        if (!response.ok) throw new Error("Gagal mengambil data reservasi");

        const data = await response.json();
        
        // Data dari Laravel diasumsikan sudah menggabungkan services dan profiles
        const merged = data as Row[];
        setRows(merged);

        // SET JUDUL DINAMIS
        if (isOperator) {
          setDynamicTitle("Penugasan Saya");
        } else if (!isSuperAdmin && role?.startsWith("admin_")) {
          if (merged.length > 0 && merged[0].services) {
            setDynamicTitle(`Reservasi ${merged[0].services.name}`);
          } else {
            const fallbackName = role.replace("admin_", "").split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
            setDynamicTitle(`Reservasi ${fallbackName}`);
          }
        } else {
          setDynamicTitle("Semua Reservasi");
        }
      } catch (error) {
        console.error("Error fetching reservations:", error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [role, user, roleLoading, isOperator, isSuperAdmin]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (isSuperAdmin && serviceFilter !== "all" && r.services?.slug !== serviceFilter) return false;

      if (q.trim()) {
        const needle = q.toLowerCase();
        const hay = [r.department, r.profiles?.name, r.profiles?.email, r.services?.name, r.location].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [rows, q, status, serviceFilter, isSuperAdmin]);

  const pageDesc = isOperator ? "Daftar layanan yang perlu Anda tangani." : 
                   isSuperAdmin ? "Tinjau dan kelola semua tiket layanan BPS." :
                   "Kelola tiket layanan di divisi Anda.";

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{dynamicTitle}</h1>
          <p className="text-sm text-muted-foreground">{pageDesc}</p>
        </div>
      </div>

      {isSuperAdmin && (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-2">
          <Button 
            variant={serviceFilter === "all" ? "default" : "outline"} 
            size="sm" 
            onClick={() => setServiceFilter("all")}
            className="rounded-full shadow-sm"
          >
            <LayoutGrid className="mr-2 h-4 w-4" /> Semua
          </Button>
          
          {servicesList.map(s => {
            let Icon = BookOpen;
            if (s.slug.includes("statcall") || s.slug.includes("konsultasi")) Icon = Headset;
            if (s.slug.includes("data") || s.slug.includes("statistik")) Icon = Database;

            return (
              <Button 
                key={s.slug}
                variant={serviceFilter === s.slug ? "default" : "outline"} 
                size="sm" 
                onClick={() => setServiceFilter(s.slug)}
                className="rounded-full shadow-sm"
              >
                <Icon className="mr-2 h-4 w-4" /> {s.name}
              </Button>
            );
          })}
        </div>
      )}

      <Card className="mb-4 border-border p-4">
        <div className={`grid gap-3 ${isSuperAdmin ? 'sm:grid-cols-2' : 'sm:grid-cols-2'}`}>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari instansi, nama, kelurahan..." className="pl-9" />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua status</SelectItem>
              <SelectItem value="pending">Menunggu</SelectItem>
              <SelectItem value="process">Diproses</SelectItem>
              <SelectItem value="on_going">Berlangsung</SelectItem>
              <SelectItem value="completed">Selesai</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {loading || roleLoading ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Memuat data...</div>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed border-border p-12 text-center text-sm text-muted-foreground">
          {q || status !== "all" 
            ? "Tidak ada reservasi yang cocok dengan pencarian Anda." 
            : "Belum ada antrean baru di layanan ini."}
        </Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map((r) => {
            const hasScheduling = Array.isArray(r.services?.form_schema) && r.services?.form_schema.some((f: any) => f.name === 'scheduling');

            return (
              <Link key={r.id} to="/admin/reservations/$id" params={{ id: r.id }}>
                <Card className="border-border p-4 transition-all hover:shadow-md bg-white">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary">
                          {r.services?.name}
                        </span>
                        <Badge variant="outline" className={statusColor[r.status]}>{statusLabel[r.status]}</Badge>
                      </div>
                      
                      <div className="mt-1 truncate font-semibold text-lg text-foreground">
                        {r.department ?? "-"}
                      </div>
                      
                      <div className="mt-0.5 truncate text-xs text-muted-foreground">
                        {r.profiles?.name ?? "User"} {r.profiles?.email ? `· ${r.profiles.email}` : ""}
                      </div>

                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {hasScheduling && r.reservation_date && (
                          <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{new Date(r.reservation_date).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</span>
                        )}
                        
                        {hasScheduling && (
                           <>
                             <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{r.metode === "online" ? "Online" : r.metode === "offline" ? "Offline" : r.location ? `Kec. ${r.location}` : "Lokasi"}</span>
                             {r.number_of_participants > 0 && <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />{r.number_of_participants} peserta</span>}
                           </>
                        )}
                        
                        {!hasScheduling && (
                          <span className="inline-flex items-center gap-1.5"><Database className="h-3.5 w-3.5" /> Data Pengajuan Sektoral</span>
                        )}
                      </div>

                    </div>
                    
                    <div className="text-right text-[10px] uppercase tracking-tighter text-muted-foreground">
                      Diajukan pada<br />
                      <span className="text-xs font-medium tracking-normal text-foreground">
                        {new Date(r.created_at).toLocaleDateString("id-ID", { dateStyle: "medium" })}
                      </span>
                    </div>

                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  );
}