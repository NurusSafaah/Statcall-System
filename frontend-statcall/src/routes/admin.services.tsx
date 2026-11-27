import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Loader2, Plus, Pencil, Trash2, ArrowRight, ArrowLeft, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { usePermissions } from "@/hooks/use-permissions";
import { useRole } from "@/hooks/use-role";
import {
  OPD_INSTANSI_OPTIONS,
  PURPOSE_OPTIONS,
  SURABAYA_DISTRICTS,
} from "@/lib/form-options";

export const Route = createFileRoute("/admin/services")({
  head: () => ({ meta: [{ title: "Layanan — Panel Admin" }] }),
  component: AdminServices,
});

const AVAILABLE_FORM_FIELDS = [
  {
    key: "department",
    label: "Asal Instansi",
    desc: "Pilihan daftar OPD/Dinas dengan opsi 'Lainnya' untuk mengetik instansi di luar daftar.",
    options: OPD_INSTANSI_OPTIONS,
  },
  {
    key: "purpose",
    label: "Tujuan Pemanfaatan",
    desc: "Pilihan otomatis: Tugas Sekolah / Tugas Kuliah, Pemerintahan, Komersial, Penelitian.",
    options: PURPOSE_OPTIONS,
  },
  {
    key: "reservation_date",
    label: "Tanggal Konsultasi",
    desc: "Pemilihan tanggal dan waktu pelaksanaan konsultasi.",
    options: [] as string[],
  },
  {
    key: "metode",
    label: "Metode Konsultasi",
    desc: "Pilihan metode pelaksanaan: Daring (Zoom) atau Luring.",
    options: ["Daring (Zoom)", "Luring"],
  },
  {
    key: "location",
    label: "Lokasi",
    desc: "Lokasi pertemuan (dikosongkan jika daring/Zoom).",
    options: [] as string[],
  },
  {
    key: "village",
    label: "Kelurahan",
    desc: "Nama kelurahan/desa terkait pembinaan.",
    options: [] as string[],
  },
  {
    key: "district",
    label: "Kecamatan",
    desc: "Pilihan otomatis kecamatan di Kota Surabaya.",
    options: SURABAYA_DISTRICTS,
  },
  {
    key: "material",
    label: "Materi / Permasalahan",
    desc: "Materi yang ingin dikonsultasikan atau permasalahan/kebutuhan.",
    options: [] as string[],
  },
  {
    key: "number_of_participants",
    label: "Perkiraan Jumlah Peserta",
    desc: "Perkiraan jumlah peserta yang mengikuti sesi.",
    options: [] as string[],
  },
] as const;

function toSlugPart(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/^admin[_-]?/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function AdminServices() {
  const navigate = useNavigate();
  const { hasPermission, loading: permsLoading } = usePermissions();
  const { isSuperAdmin, role } = useRole();

  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<any | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    name: "",
    image: "",
    description: "",
    admin_role_name: "",
    admin_role_slug: "",
    form_schema: ["department", "material"] as string[],
  });

  const loadServices = async () => {
    try {
      setLoading(true);
      const url = new URL("http://localhost:8000/api/services");
      if (role && role.startsWith("admin_")) {
        url.searchParams.append("admin_slug", role.slice(6));
      }
      const response = await fetch(url.toString(), { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Gagal mengambil daftar layanan");
      const data = await response.json();
      setRows(data || []);
    } catch {
      toast.error("Gagal memuat layanan");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (permsLoading) return;
    if (!hasPermission("view_services")) {
      toast.error("Akses Ditolak!");
      navigate({ to: "/admin" });
      return;
    }
    loadServices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permsLoading, role]);

  const openCreateModal = () => {
    if (!isSuperAdmin && !hasPermission("create_services")) {
      toast.error("Penambahan layanan hanya dapat dilakukan oleh Super Admin.");
      return;
    }
    setEditingService(null);
    setImageFile(null);
    setStep(1);
    setForm({
      name: "",
      image: "",
      description: "",
      admin_role_name: "",
      admin_role_slug: "",
      form_schema: ["department", "material"],
    });
    setIsModalOpen(true);
  };

  const handleEdit = (service: any) => {
    setEditingService(service);
    setImageFile(null);
    setStep(1);
    const rawSchema: string[] = Array.isArray(service.form_schema)
      ? service.form_schema
      : typeof service.form_schema === "string"
        ? JSON.parse(service.form_schema || "[]")
        : ["department", "material"];

    const normalizedSchema = Array.from(
      new Set(rawSchema.map((item) => (item === "department_select" ? "department" : item)))
    );

    setForm({
      name: service.name || "",
      image: service.image || service.logo_url || "",
      description: service.description || "",
      admin_role_name: service.admin_role_name || `Admin ${service.name || ""}`,
      admin_role_slug: service.admin_role_slug || `admin_${service.slug || ""}`,
      form_schema: normalizedSchema.length > 0 ? normalizedSchema : ["department", "material"],
    });
    setIsModalOpen(true);
  };

  const toggleFormField = (key: string) => {
    setForm((prev) => {
      const exists = prev.form_schema.includes(key);
      return {
        ...prev,
        form_schema: exists
          ? prev.form_schema.filter((item) => item !== key)
          : [...prev.form_schema, key],
      };
    });
  };

  const handleGoToStep2 = () => {
    if (!form.name.trim()) {
      toast.error("Nama layanan wajib diisi.");
      return;
    }
    const basePart = toSlugPart(form.name) || "layanan";
    setForm((prev) => ({
      ...prev,
      admin_role_name: prev.admin_role_name.trim() || `Admin ${prev.name.trim()}`,
      admin_role_slug: prev.admin_role_slug.trim() || `admin_${basePart}`,
    }));
    setStep(2);
  };

  const handleGoToStep3 = () => {
    setStep(3);
  };

  const handleSaveService = async () => {
    if (!form.name.trim()) {
      toast.error("Nama layanan wajib diisi.");
      setStep(1);
      return;
    }
    if (form.form_schema.length === 0) {
      toast.error("Pilih minimal satu isian form untuk layanan ini.");
      return;
    }

    const basePart = toSlugPart(form.admin_role_slug || form.name) || "layanan";
    const finalAdminSlug = `admin_${basePart}`;
    const finalAdminName = form.admin_role_name.trim() || `Admin ${form.name.trim()}`;

    setSubmitting(true);
    try {
      const endpoint = editingService
        ? `http://localhost:8000/api/admin/services/${editingService.id}`
        : "http://localhost:8000/api/admin/services";

      let response: Response;
      if (imageFile) {
        const bodyData = new FormData();
        bodyData.append("name", form.name.trim());
        bodyData.append("description", form.description.trim());
        bodyData.append("admin_role_name", finalAdminName);
        bodyData.append("admin_role_slug", finalAdminSlug);
        bodyData.append("image_file", imageFile);
        form.form_schema.forEach((fieldKey, idx) => {
          bodyData.append(`form_schema[${idx}]`, fieldKey);
        });
        if (editingService) {
          bodyData.append("_method", "PUT");
        }
        response = await fetch(endpoint, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: bodyData,
        });
      } else {
        response = await fetch(endpoint, {
          method: editingService ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            name: form.name.trim(),
            image: form.image.trim() || null,
            description: form.description.trim(),
            admin_role_name: finalAdminName,
            admin_role_slug: finalAdminSlug,
            form_schema: form.form_schema,
          }),
        });
      }

      const data = await response.json().catch(() => null);
      if (!response.ok || data?.status === "error") {
        throw new Error(data?.message || "Gagal menyimpan layanan");
      }

      toast.success(
        editingService
          ? "Layanan, admin, dan isian form berhasil diperbarui!"
          : "Layanan baru, admin, dan isian form berhasil disimpan!"
      );
      setIsModalOpen(false);
      await loadServices();
    } catch (error: any) {
      toast.error(error?.message || "Gagal menyimpan layanan");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Yakin ingin menghapus layanan ini?")) return;
    try {
      const response = await fetch(`http://localhost:8000/api/admin/services/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Gagal menghapus");
      toast.success("Layanan dihapus");
      loadServices();
    } catch {
      toast.error("Gagal menghapus layanan");
    }
  };

  if (permsLoading || loading) {
    return (
      <div className="p-12 text-center">
        <Loader2 className="animate-spin h-8 w-8 mx-auto text-primary" />
        <p className="mt-2 text-sm text-muted-foreground">Memuat data...</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Layanan</h1>
          <p className="text-sm text-muted-foreground">Kelola katalog layanan BPS.</p>
        </div>
        {(isSuperAdmin || hasPermission("create_services")) && (
          <Button onClick={openCreateModal}>
            <Plus className="mr-2 h-4 w-4" /> Tambah Layanan
          </Button>
        )}
      </div>

      <div className="grid gap-3">
        {rows.length > 0 ? (
          rows.map((s) => (
            <Card key={s.id} className="p-4 flex justify-between items-center gap-4">
              <div className="flex items-center gap-4">
                {(s.image || s.logo_url) && (
                  <img
                    src={s.image || s.logo_url}
                    alt={s.name}
                    className="h-14 w-14 rounded-md object-cover border border-border shrink-0"
                  />
                )}
                <div className="space-y-1">
                  <p className="font-bold">{s.name}</p>
                  <p className="text-sm text-muted-foreground">{s.description}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <Badge variant="secondary" className="text-xs">
                      Role: {s.admin_role_name || `Admin ${s.name}`} ({s.admin_role_slug || `admin_${s.slug}`})
                    </Badge>
                    {Array.isArray(s.form_schema) && s.form_schema.length > 0 && (
                      <Badge variant="outline" className="text-xs">
                        {s.form_schema.length} Isian Form
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                {hasPermission("edit_services") && (
                  <Button size="sm" variant="outline" onClick={() => handleEdit(s)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
                {hasPermission("delete_services") && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive"
                    onClick={() => handleDelete(s.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </Card>
          ))
        ) : (
          <div className="p-8 text-center text-sm text-muted-foreground border-2 border-dashed rounded-lg">
            Belum ada layanan yang tersedia.
          </div>
        )}
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              {editingService ? "Edit Layanan" : "Tambah Layanan Baru"}
            </DialogTitle>
            <DialogDescription>
              {step === 1
                ? "Langkah 1 dari 3: Detail layanan (nama, gambar, dan deskripsi)."
                : step === 2
                  ? "Langkah 2 dari 3: Nama admin dan slug admin layanan."
                  : "Langkah 3 dari 3: Pilih isian form reservasi sesuai kebutuhan layanan."}
            </DialogDescription>
          </DialogHeader>

          {step === 1 && (
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="service-name">Nama Layanan</Label>
                <Input
                  id="service-name"
                  placeholder="Contoh: Layanan Konsultasi Statistik"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-image-file">Gambar Layanan (File)</Label>
                <Input
                  id="service-image-file"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-image-url">Atau URL / Path Gambar</Label>
                <Input
                  id="service-image-url"
                  placeholder="Contoh: https://... atau /images/layanan.png"
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="service-desc">Deskripsi Layanan</Label>
                <Input
                  id="service-desc"
                  placeholder="Deskripsi singkat layanan"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="admin-role-name">Nama Admin</Label>
                <Input
                  id="admin-role-name"
                  placeholder="Contoh: Admin Konsultasi Statistik"
                  value={form.admin_role_name}
                  onChange={(e) => setForm({ ...form, admin_role_name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-role-slug">Slug Admin</Label>
                <Input
                  id="admin-role-slug"
                  placeholder="Contoh: admin_konsultasi-statistik"
                  value={form.admin_role_slug}
                  onChange={(e) => setForm({ ...form, admin_role_slug: e.target.value })}
                />
                <p className="text-[11px] text-muted-foreground">
                  Akan disimpan sebagai kode role berawalan <code className="font-mono">admin_</code>.
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3 py-2 max-h-80 overflow-y-auto pr-1">
              <Label className="text-xs font-bold uppercase text-muted-foreground">
                Pilih Isian Form Reservasi
              </Label>
              <div className="space-y-2">
                {AVAILABLE_FORM_FIELDS.map((field) => {
                  const checked = form.form_schema.includes(field.key);
                  return (
                    <label
                      key={field.key}
                      className="flex items-start justify-between gap-3 p-2.5 rounded-md border border-border cursor-pointer hover:bg-muted/40"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-medium">{field.label}</div>
                        <div className="text-xs text-muted-foreground">{field.desc}</div>
                        {field.options.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {field.options.slice(0, 3).map((opt) => (
                              <span
                                key={opt}
                                className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground"
                              >
                                {opt}
                              </span>
                            ))}
                            {field.options.length > 3 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                                +{field.options.length - 3} pilihan
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFormField(field.key)}
                        className="mt-1 h-4 w-4 accent-primary shrink-0"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            {step === 1 && (
              <>
                <Button variant="outline" onClick={() => setIsModalOpen(false)}>
                  Batal
                </Button>
                <Button onClick={handleGoToStep2}>
                  Lanjut ke Admin <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </>
            )}

            {step === 2 && (
              <>
                <Button variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="mr-2 h-4 w-4" /> Kembali
                </Button>
                <Button onClick={handleGoToStep3}>
                  Lanjut ke Isian Form <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </>
            )}

            {step === 3 && (
              <>
                <Button variant="outline" onClick={() => setStep(2)} disabled={submitting}>
                  <ArrowLeft className="mr-2 h-4 w-4" /> Kembali
                </Button>
                <Button onClick={handleSaveService} disabled={submitting}>
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {submitting ? "Menyimpan..." : "Simpan Layanan"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}