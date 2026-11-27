import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, LayoutGrid, Star, Quote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { toast } from "sonner";
import bgHero from "@/assets/bg-hero.jpg"; // Pastikan bg-hero.jpg masih ada di folder assets

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BPS Kota Surabaya — Reservasi Layanan Online" },
      { name: "description", content: "Reservasi online layanan BPS Kota Surabaya: konsultasi statistik (StatCall), Satu Data Indonesia, dan Desa Cantik." },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  // Menggunakan default value aman seperti yang kita perbaiki di useRole
  const { user = null, loading: authLoading = true } = useAuth() || {};
  const { isAnyAdmin, isOperator, loading: roleLoading } = useRole();
  const navigate = useNavigate();
  
  const [dbServices, setDbServices] = useState<any[]>([]);
  const [feedbacks, setFeedbacks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // State untuk menyimpan nomor HP dari Database
  const [userPhone, setUserPhone] = useState<string | null>(null);

  // 1. Ambil data HP pengguna dari API Laravel
  useEffect(() => {
    const fetchUserPhone = async () => {
      if (user && user.id) {
        try {
          const res = await fetch(`http://localhost:8000/api/users/${user.id}`, {
            headers: { 'Accept': 'application/json' }
          });
          if (res.ok) {
            const data = await res.json();
            setUserPhone(data.phone);
          }
        } catch (err) {
          console.error("Gagal mengambil data HP user:", err);
        }
      }
    };
    fetchUserPhone();
  }, [user]);

  const handleReservation = (slug: string = "") => {
    if (!user) {
      toast.info("Silakan masuk terlebih dahulu");
      navigate({ to: "/auth" });
      return;
    }

    // Cek menggunakan userPhone dari DB (atau fallback ke user object jika ada)
    // @ts-ignore
    const currentPhone = userPhone || user.phone; 
    
    if (!currentPhone || currentPhone.trim() === "") {
      toast.warning("Profil Belum Lengkap", {
        description: "Anda wajib melengkapi nomor WhatsApp di halaman profil sebelum melakukan reservasi.",
      });
      navigate({ to: "/profile" });
      return;
    }

    if (slug) {
      navigate({ to: "/reservation/$slug", params: { slug } });
    } else {
      navigate({ to: "/services" });
    }
  };

  // 2. Ambil data Services & Feedbacks dari API Laravel
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Tarik data service
        const resServices = await fetch("http://localhost:8000/api/services", {
          headers: { 'Accept': 'application/json' }
        });
        if (resServices.ok) {
          const sData = await resServices.json();
          setDbServices(sData);
        }

        // Tarik data Feedback (menggunakan endpoint admin karena sudah direlasikan di sana)
        const resFeedbacks = await fetch("http://localhost:8000/api/admin/feedback?limit=6", {
          headers: { 'Accept': 'application/json' }
        });
        
        if (resFeedbacks.ok) {
          const fData = await resFeedbacks.json();
          
          if (fData && fData.data) {
            // Filter yang rating-nya bagus (>= 4) dan format datanya
            const goodFeedbacks = fData.data.filter((f: any) => f.rating >= 4);
            const formatted = goodFeedbacks.map((f: any) => ({
              rating: f.rating ?? 5,
              testimony: f.testimony_user ?? "",
              userName: f.users?.name || "Responden BPS",
              instansi: f.reservations?.department || "Masyarakat Umum"
            }));
            setFeedbacks(formatted);
          }
        }
      } catch (err) {
        console.error("💥 Error fatal saat fetch data home:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (authLoading || roleLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">Memuat...</div>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <section className="relative flex items-center justify-center min-h-[70vh] overflow-hidden">
          <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url(${bgHero})` }} />
          <div className="absolute inset-0 bg-linear-to-b from-blue-950/90 via-blue-900/70 to-background" />
          <div className="container relative mx-auto px-4 py-16 z-10 flex flex-col items-center justify-center text-center">
            <div className="mx-auto max-w-3xl text-white">
              <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-blue-400/40 bg-blue-500/20 px-3 py-1 text-xs font-semibold tracking-wide backdrop-blur-md text-blue-50">
                <CheckCircle2 className="h-3.5 w-3.5 text-blue-300" /> Terpercaya & Resmi
              </div>
              <h1 className="text-3xl font-bold leading-tight sm:text-4xl md:text-5xl drop-shadow-lg">
                Reservasi Layanan Statistik <br className="hidden sm:block" /> secara Online
              </h1>
              <p className="mt-4 text-sm sm:text-base md:text-lg text-blue-100 drop-shadow max-w-2xl mx-auto">
                Akses layanan unggulan BPS Kota Surabaya dalam satu platform yang terintegrasi.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button onClick={() => handleReservation()} size="lg" className="bg-primary text-primary-foreground hover:bg-primary/90 px-7 rounded-full shadow-xl transition-transform hover:scale-105">
                  Mulai Reservasi <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="container mx-auto px-4 py-16 relative z-20">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <h2 className="text-2xl font-bold text-foreground sm:text-3xl">Layanan Unggulan Kami</h2>
            <p className="mt-2 text-muted-foreground">Pilih layanan sesuai kebutuhan Anda.</p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {dbServices.map((s) => (
              <Card key={s.slug} className="group flex flex-col border-border p-6 transition-all hover:-translate-y-1 hover:shadow-lg bg-card/50 backdrop-blur-sm">
                <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-lg bg-white p-2 shadow-sm border border-slate-100">
                  {s.logo_url ? <img src={s.logo_url} alt={s.name} className="h-full w-full object-contain" /> : <LayoutGrid className="h-8 w-8 text-primary/50" />}
                </div>
                <h3 className="text-lg font-semibold text-foreground">{s.name}</h3>
                <p className="mt-2 flex-1 text-sm text-muted-foreground line-clamp-3">{s.description}</p>
                <Button onClick={() => handleReservation(s.slug)} variant="ghost" className="mt-4 justify-start px-0 text-primary hover:bg-transparent">
                  Reservasi Sekarang <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Button>
              </Card>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-muted/30 py-20">
          <div className="container mx-auto px-4">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <h2 className="text-2xl font-bold text-foreground sm:text-3xl">Apa Kata Mereka?</h2>
              <p className="mt-2 text-muted-foreground">Testimoni nyata dari para pengguna layanan BPS Kota Surabaya.</p>
            </div>
            {feedbacks.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground italic">Belum ada testimoni untuk ditampilkan.</p>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {feedbacks.map((f, i) => (
                  <Card key={i} className="relative flex flex-col border-border p-6 shadow-sm bg-background transition-all hover:shadow-md">
                    <Quote className="absolute right-6 top-6 h-8 w-8 text-primary/5" />
                    <div className="flex gap-0.5 mb-4">
                      {Array.from({ length: f.rating || 5 }).map((_, idx) => (
                        <Star key={idx} className="h-4 w-4 fill-warning text-warning" />
                      ))}
                    </div>
                    <p className="flex-1 text-sm italic text-foreground leading-relaxed mb-6">"{f.testimony || "Layanan sangat memuaskan dan profesional."}"</p>
                    <div className="mt-auto pt-4 border-t border-border/50 flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
                        {(f.userName || "U").substring(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-foreground truncate">{f.userName}</p>
                        <p className="text-[11px] font-medium text-primary uppercase tracking-tight truncate">{f.instansi}</p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="py-20">
          <div className="container mx-auto px-4 text-center">
            <h2 className="text-2xl font-bold mb-10 sm:text-3xl">Cara Kerja</h2>
            <div className="grid gap-6 md:grid-cols-4 text-left">
              {[
                { n: "1", t: "Daftar / Masuk", d: "Buat akun untuk mulai mengajukan layanan." },
                { n: "2", t: "Pilih Layanan", d: "Tentukan jenis konsultasi atau kebutuhan data." },
                { n: "3", t: "Isi Form", d: "Lengkapi detail reservasi secara online." },
                { n: "4", t: "Selesai", d: "Ikuti sesi konsultasi dan berikan feedback." },
              ].map((s) => (
                <div key={s.n} className="rounded-xl border border-border bg-card p-6 shadow-sm transition-all hover:shadow-md">
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">{s.n}</div>
                  <h4 className="font-semibold text-foreground">{s.t}</h4>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{s.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}