import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, LayoutGrid } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/services")({
  head: () => ({
    meta: [
      { title: "Pilih Layanan — Layanan Statistik" },
      { name: "description", content: "Daftar layanan BPS Kota Surabaya." },
    ],
  }),
  component: ServicesPage,
});

interface ServiceDB {
  id: number;
  name: string;
  slug: string;
  description: string;
  image?: string | null;
  logo_url: string | null;
  features: string[] | null;
}

function ServicesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [userPhone, setUserPhone] = useState<string | null>(null);
  const [servicesList, setServicesList] = useState<ServiceDB[]>([]);
  const [loading, setLoading] = useState(true);
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const fetchUserPhone = async () => {
      if (user) {
        try {
          const response = await fetch(`http://localhost:8000/api/users/${user.id}`, {
            headers: { Accept: "application/json" },
          });
          if (response.ok) {
            const data = await response.json();
            setUserPhone(data.phone);
          }
        } catch (error) {
          console.error("Gagal mengecek nomor HP:", error);
        }
      }
    };
    if (user) fetchUserPhone();
  }, [user]);

  useEffect(() => {
    const fetchServices = async () => {
      setLoading(true);
      try {
        const response = await fetch("http://localhost:8000/api/services", {
          headers: { Accept: "application/json" },
        });

        if (response.ok) {
          const data = await response.json();
          setServicesList(data);
        } else {
          console.error("Gagal memuat layanan dari server");
        }
      } catch (error) {
        console.error("Error fetching services:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchServices();
  }, []);

  const handleStartReservation = (slug: string) => {
    if (!user) {
      toast.info("Silakan masuk terlebih dahulu");
      navigate({ to: "/auth" });
      return;
    }

    if (!userPhone || userPhone.trim() === "") {
      toast.warning("Nomor WhatsApp Diperlukan", {
        description: "Harap lengkapi profil Anda sebelum melanjutkan reservasi.",
      });
      navigate({ to: "/profile" });
      return;
    }

    navigate({ to: "/reservation/$slug", params: { slug } });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <main className="container mx-auto max-w-6xl px-4 py-12 flex-1">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <h1 className="text-3xl font-bold text-foreground">Pilih Layanan</h1>
          <p className="mt-2 text-muted-foreground">Pilih salah satu layanan untuk membuat reservasi.</p>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mb-4" />
            Memuat daftar layanan...
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {servicesList.map((s) => {
              const imgSrc = s.image || s.logo_url;
              const isBroken = brokenImages[s.id];

              return (
                <Card
                  key={s.slug}
                  className="flex flex-col border-border p-6 transition-all hover:-translate-y-1 hover:shadow-lg bg-card/50"
                >
                  <div className="mb-4 inline-flex h-20 w-20 items-center justify-center rounded-lg bg-white p-2 shadow-sm border border-slate-100">
                    {imgSrc && !isBroken ? (
                      <img
                        src={imgSrc}
                        alt={`Logo ${s.name}`}
                        className="h-full w-full object-contain"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [s.id]: true }))
                        }
                      />
                    ) : (
                      <LayoutGrid className="h-10 w-10 text-primary/50" />
                    )}
                  </div>
                  <h2 className="text-xl font-semibold text-foreground">{s.name}</h2>
                  <p className="mt-2 flex-1 text-sm text-muted-foreground leading-relaxed">
                    {s.description || "Layanan terbaru dari BPS Kota Surabaya."}
                  </p>

                  {Array.isArray(s.features) && s.features.length > 0 && (
                    <ul className="mt-4 space-y-2 text-sm text-foreground">
                      {s.features.map((f, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                          {f}
                        </li>
                      ))}
                    </ul>
                  )}

                  <Button onClick={() => handleStartReservation(s.slug)} className="mt-6 w-full">
                    Buat Reservasi <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Card>
              );
            })}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}