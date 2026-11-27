import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import {
  OPD_INSTANSI_OPTIONS,
  PURPOSE_OPTIONS,
  SURABAYA_DISTRICTS,
} from "@/lib/form-options";

export const Route = createFileRoute("/reservation/$slug")({
  head: () => ({
    meta: [
      { title: "Buat Reservasi — Layanan Statistik" },
      { name: "description", content: "Form reservasi layanan BPS Kota Surabaya." },
    ],
  }),
  component: CreateReservationPage,
});

interface ServiceDetailDB {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image?: string | null;
  logo_url: string | null;
  form_schema?: string[] | string | null;
}

const DEFAULT_FIELDS = [
  "department",
  "purpose",
  "reservation_date",
  "metode",
  "location",
  "material",
  "number_of_participants",
];

function parseFormSchema(rawSchema: ServiceDetailDB["form_schema"]): string[] {
  if (Array.isArray(rawSchema)) {
    return rawSchema.filter((item): item is string => typeof item === "string" && item.length > 0);
  }
  if (typeof rawSchema === "string" && rawSchema.trim() !== "") {
    try {
      const parsed = JSON.parse(rawSchema);
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
      }
    } catch {
      return [];
    }
  }
  return [];
}

function CreateReservationPage() {
  const { slug } = Route.useParams();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [service, setService] = useState<ServiceDetailDB | null>(null);
  const [activeFields, setActiveFields] = useState<string[]>(DEFAULT_FIELDS);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    department_select: "",
    department_other: "",
    purpose: PURPOSE_OPTIONS[0],
    reservation_date: "",
    metode: "Daring (Zoom)",
    location: "",
    village: "",
    district: SURABAYA_DISTRICTS[0],
    material: "",
    number_of_participants: "1",
  });

  useEffect(() => {
    if (!authLoading && !user) {
      toast.info("Silakan masuk terlebih dahulu");
      navigate({ to: "/auth" });
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    const fetchService = async () => {
      setLoading(true);
      try {
        const res = await fetch(`http://localhost:8000/api/services/${slug}`, {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error("Layanan tidak ditemukan");
        const data: ServiceDetailDB = await res.json();
        const schema = parseFormSchema(data?.form_schema).map((item) =>
          item === "department_select" ? "department" : item
        );
        setService(data);
        setActiveFields(schema.length > 0 ? Array.from(new Set(schema)) : DEFAULT_FIELDS);
      } catch (err: any) {
        toast.error(err?.message || "Gagal memuat layanan");
        navigate({ to: "/services" });
      } finally {
        setLoading(false);
      }
    };

    fetchService();
  }, [slug, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !service) return;

    const hasDepartmentField = activeFields.includes("department");
    if (hasDepartmentField && !formData.department_select) {
      toast.error("Silakan pilih asal instansi terlebih dahulu.");
      return;
    }

    const resolvedDepartment = hasDepartmentField
      ? formData.department_select === "Lainnya"
        ? formData.department_other.trim()
        : formData.department_select
      : "-";

    if (hasDepartmentField && formData.department_select === "Lainnya" && !resolvedDepartment) {
      toast.error("Silakan tulis nama instansi Anda.");
      return;
    }

    setSubmitting(true);
    try {
      const dynamicResponses: Record<string, any> = {};
      activeFields.forEach((key) => {
        if (key === "number_of_participants") {
          dynamicResponses[key] = Number(formData.number_of_participants) || 1;
        } else if (key === "department") {
          dynamicResponses[key] = resolvedDepartment;
        } else {
          dynamicResponses[key] = (formData as any)[key] ?? "";
        }
      });

      const resolvedLocation = activeFields.includes("district")
        ? [formData.village.trim(), formData.district ? `Kec. ${formData.district}` : ""]
            .filter(Boolean)
            .join(", ")
        : formData.location.trim() || null;

      const payload = {
        service_id: Number(service.id),
        user_id: Number(user.id),
        status: "pending",
        department: resolvedDepartment,
        purpose: activeFields.includes("purpose")
          ? formData.purpose
          : formData.material.trim() || null,
        material: activeFields.includes("material") ? formData.material.trim() || null : null,
        reservation_date: activeFields.includes("reservation_date")
          ? formData.reservation_date || null
          : null,
        metode: activeFields.includes("metode") ? formData.metode : "online",
        location: resolvedLocation,
        number_of_participants: activeFields.includes("number_of_participants")
          ? Number(formData.number_of_participants) || 1
          : 1,
        dynamic_responses: dynamicResponses,
      };

      const res = await fetch("http://localhost:8000/api/reservations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(result?.message || "Gagal mengirim reservasi");
      }

      toast.success("Reservasi berhasil dibuat!");
      const createdId = result?.id ?? result?.data?.id;
      if (createdId) {
        navigate({ to: "/reservation/detail/$id", params: { id: String(createdId) } });
      } else {
        navigate({ to: "/dashboard" });
      }
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengirim reservasi");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <main className="container mx-auto max-w-3xl px-4 py-10 flex-1">
        <div className="mb-6">
          <Button asChild variant="ghost" size="sm">
            <Link to="/services">
              <ArrowLeft className="mr-2 h-4 w-4" /> Kembali ke Layanan
            </Link>
          </Button>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
            Memuat formulir reservasi...
          </div>
        ) : service ? (
          <Card className="p-6 md:p-8 border-border bg-card shadow-sm">
            <div className="border-b pb-5 mb-6">
              <div className="text-xs font-bold uppercase tracking-wider text-primary">
                Formulir Reservasi
              </div>
              <h1 className="text-2xl font-bold text-foreground mt-1">{service.name}</h1>
              {service.description && (
                <p className="text-sm text-muted-foreground mt-2">{service.description}</p>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {activeFields.includes("department") && (
                <div className="space-y-2">
                  <Label htmlFor="department_select">Asal Instansi</Label>
                  <select
                    id="department_select"
                    value={formData.department_select}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        department_select: e.target.value,
                        department_other:
                          e.target.value === "Lainnya" ? formData.department_other : "",
                      })
                    }
                    required
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="" disabled>
                      -- Pilih Asal Instansi --
                    </option>
                    {OPD_INSTANSI_OPTIONS.map((opd) => (
                      <option key={opd} value={opd}>
                        {opd}
                      </option>
                    ))}
                  </select>
                  {formData.department_select === "Lainnya" && (
                    <Input
                      id="department_other"
                      placeholder="Tuliskan nama kampus, perusahaan, atau instansi Anda"
                      value={formData.department_other}
                      onChange={(e) =>
                        setFormData({ ...formData, department_other: e.target.value })
                      }
                      required
                    />
                  )}
                </div>
              )}

              {activeFields.includes("purpose") && (
                <div className="space-y-1.5">
                  <Label htmlFor="purpose">Tujuan Pemanfaatan</Label>
                  <select
                    id="purpose"
                    value={formData.purpose}
                    onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    {PURPOSE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeFields.includes("reservation_date") && (
                <div className="space-y-1.5">
                  <Label htmlFor="reservation_date">Tanggal Konsultasi</Label>
                  <Input
                    id="reservation_date"
                    type="datetime-local"
                    value={formData.reservation_date}
                    onChange={(e) => setFormData({ ...formData, reservation_date: e.target.value })}
                  />
                </div>
              )}

              {activeFields.includes("metode") && (
                <div className="space-y-1.5">
                  <Label htmlFor="metode">Metode Konsultasi</Label>
                  <select
                    id="metode"
                    value={formData.metode}
                    onChange={(e) => setFormData({ ...formData, metode: e.target.value })}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="Daring (Zoom)">Daring (Zoom)</option>
                    <option value="Luring">Luring</option>
                  </select>
                </div>
              )}

              {activeFields.includes("location") && (
                <div className="space-y-1.5">
                  <Label htmlFor="location">Lokasi</Label>
                  <Input
                    id="location"
                    placeholder="Kosongkan jika konsultasi melalui Zoom"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  />
                </div>
              )}

              {activeFields.includes("village") && (
                <div className="space-y-1.5">
                  <Label htmlFor="village">Kelurahan</Label>
                  <Input
                    id="village"
                    placeholder="Masukkan nama kelurahan"
                    value={formData.village}
                    onChange={(e) => setFormData({ ...formData, village: e.target.value })}
                  />
                </div>
              )}

              {activeFields.includes("district") && (
                <div className="space-y-1.5">
                  <Label htmlFor="district">Kecamatan</Label>
                  <select
                    id="district"
                    value={formData.district}
                    onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    {SURABAYA_DISTRICTS.map((kec) => (
                      <option key={kec} value={kec}>
                        {kec}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeFields.includes("material") && (
                <div className="space-y-1.5">
                  <Label htmlFor="material">Materi / Permasalahan</Label>
                  <Textarea
                    id="material"
                    rows={4}
                    placeholder="Tuliskan materi yang ingin dikonsultasikan atau permasalahan/kebutuhan"
                    value={formData.material}
                    onChange={(e) => setFormData({ ...formData, material: e.target.value })}
                  />
                </div>
              )}

              {activeFields.includes("number_of_participants") && (
                <div className="space-y-1.5">
                  <Label htmlFor="number_of_participants">Perkiraan Jumlah Peserta</Label>
                  <Input
                    id="number_of_participants"
                    type="number"
                    min={1}
                    value={formData.number_of_participants}
                    onChange={(e) =>
                      setFormData({ ...formData, number_of_participants: e.target.value })
                    }
                  />
                </div>
              )}

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Mengirim Reservasi...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" /> Kirim Reservasi
                  </>
                )}
              </Button>
            </form>
          </Card>
        ) : null}
      </main>
      <SiteFooter />
    </div>
  );
}