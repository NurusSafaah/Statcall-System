import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useMemo, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Shield, ShieldAlert, ShieldCheck, Save, Loader2, Users, FileText, ArrowLeft,
  LayoutDashboard, ClipboardList, Clock, Star, Headset, Layers
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/roles")({
  head: () => ({ meta: [{ title: "Role & Hak Akses — Panel BPS" }] }),
  component: AdminRoles,
});

const permissionGroups = [
  {
    module: "Utama: Ringkasan",
    icon: <LayoutDashboard className="h-4 w-4 text-primary" />,
    permissions: [
      { key: "view_dashboard", label: "Melihat Dasbor (Ringkasan)", desc: "Akses membaca halaman analitik dan grafik." },
    ]
  },
  {
    module: "Utama: Reservasi",
    icon: <ClipboardList className="h-4 w-4 text-primary" />,
    permissions: [
      { key: "view_reservations", label: "Read: Daftar Reservasi", desc: "Akses melihat antrean reservasi masuk." },
      { key: "create_reservations", label: "Create: Buat Reservasi", desc: "Hak membuat reservasi baru (biasanya untuk User)." },
      { key: "edit_reservations", label: "Update: Ubah Status/Data", desc: "Hak memproses, mengubah status, atau mengatur jadwal reservasi." },
      { key: "assign_operator", label: "Assign: Tugaskan Operator", desc: "Hak menugaskan operator tim bertugas dan menyematkan link meeting." },
      { key: "delete_reservations", label: "Delete: Hapus Reservasi", desc: "Hak membatalkan/menghapus data reservasi." },
    ]
  },
  {
    module: "Operasional: Riwayat",
    icon: <Clock className="h-4 w-4 text-primary" />,
    permissions: [
      { key: "view_history", label: "Read: Riwayat Selesai/Batal", desc: "Akses membaca arsip layanan yang sudah ditutup." },
      { key: "delete_history", label: "Delete: Hapus Riwayat", desc: "Hak menghapus permanen log riwayat." },
    ]
  },
  {
    module: "Operasional: Notulensi",
    icon: <FileText className="h-4 w-4 text-primary" />,
    permissions: [
      { key: "view_notulensi", label: "Read: Daftar Notulensi", desc: "Akses melihat dokumen notulensi layanan." },
      { key: "create_notulensi", label: "Create: Tambah Notulensi", desc: "Hak mengunggah/membuat notulensi baru." },
      { key: "edit_notulensi", label: "Update: Edit Notulensi", desc: "Hak merevisi dokumen notulensi." },
      { key: "delete_notulensi", label: "Delete: Hapus Notulensi", desc: "Hak membuang dokumen notulensi." },
    ]
  },
  {
    module: "Operasional: Testimoni",
    icon: <Star className="h-4 w-4 text-primary" />,
    permissions: [
      { key: "view_testimoni", label: "Read: Daftar Testimoni", desc: "Akses membaca ulasan/rating dari pengguna." },
      { key: "create_testimoni", label: "Create: Beri Ulasan", desc: "Hak memberikan ulasan (khusus User)." },
      { key: "delete_testimoni", label: "Delete: Hapus Testimoni", desc: "Hak menghapus ulasan yang tidak pantas." },
    ]
  },
  {
    module: "Manajemen: Operator",
    icon: <Headset className="h-4 w-4 text-primary" />,
    permissions: [
      { key: "view_operator", label: "Read: Daftar Operator", desc: "Akses melihat jadwal dan daftar petugas." },
      { key: "create_operator", label: "Create: Tambah Operator", desc: "Hak mendaftarkan staf baru ke dalam tim." },
      { key: "edit_operator", label: "Update: Edit Profil Operator", desc: "Hak mengubah tim/jadwal operator." },
      { key: "delete_operator", label: "Delete: Hapus Operator", desc: "Hak memberhentikan/menghapus operator." },
    ]
  },
  {
    module: "Manajemen: Pengguna",
    icon: <Users className="h-4 w-4 text-primary" />,
    permissions: [
      { key: "view_users", label: "Read: Daftar Pengguna (User)", desc: "Akses melihat direktori warga/instansi terdaftar." },
      { key: "create_users", label: "Create: Tambah Pengguna", desc: "Hak mendaftarkan pengguna secara manual." },
      { key: "edit_users", label: "Update: Edit Data Pengguna", desc: "Hak mereset kata sandi atau mengubah profil pengguna." },
      { key: "delete_users", label: "Delete: Blokir/Hapus Pengguna", desc: "Hak menghapus akses pengguna dari sistem." },
    ]
  },
  {
    module: "Manajemen: Layanan",
    icon: <Layers className="h-4 w-4 text-primary" />,
    permissions: [
      { key: "view_services", label: "Read: Katalog Layanan", desc: "Akses melihat daftar layanan BPS (StatCall, dll)." },
      { key: "create_services", label: "Create: Tambah Layanan", desc: "Hak membuka produk layanan baru." },
      { key: "edit_services", label: "Update: Edit Layanan", desc: "Hak mengubah nama/deskripsi layanan." },
      { key: "delete_services", label: "Delete: Tutup Layanan", desc: "Hak menonaktifkan/menghapus layanan." },
    ]
  },
  {
    module: "Manajemen: Role & Akses",
    icon: <Shield className="h-4 w-4 text-primary" />,
    permissions: [
      { key: "view_roles", label: "Read: Lihat Konfigurasi", desc: "Akses melihat halaman Role & Akses ini." },
      { key: "manage_roles", label: "Update: Ubah Hak Akses", desc: "Hak penuh memodifikasi perizinan seluruh jabatan." },
    ]
  }
];

function AdminRoles() {
  const { user } = useAuth();
  const { role, loading: roleLoading } = useRole();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [servicesList, setServicesList] = useState<{ name: string; slug: string }[]>([]);
  const [editingRole, setEditingRole] = useState<{ id: string; name: string } | null>(null);
  const [permissions, setPermissions] = useState<{ [role: string]: { [key: string]: boolean } }>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [permRes, svcRes] = await Promise.all([
        fetch("http://localhost:8000/api/admin/roles/permissions", {
          headers: { Accept: "application/json", "Cache-Control": "no-cache" },
          cache: "no-store",
        }),
        fetch("http://localhost:8000/api/services", {
          headers: { Accept: "application/json", "Cache-Control": "no-cache" },
          cache: "no-store",
        }),
      ]);

      if (permRes.ok) {
        const permData = await permRes.json();
        const rows = Array.isArray(permData) ? permData : permData?.data ?? [];
        const formatted: { [role: string]: { [key: string]: boolean } } = {};
        rows.forEach((item: any) => {
          const rKey = String(item.role ?? "").trim();
          const pKey = String(item.permission_key ?? "").trim();
          if (!rKey || !pKey) return;
          if (!formatted[rKey]) formatted[rKey] = {};
          const enabled =
            item.is_enabled === true ||
            item.is_enabled === 1 ||
            item.is_enabled === "1" ||
            String(item.is_enabled).toLowerCase() === "true";
          formatted[rKey][pKey] = enabled;
        });
        setPermissions(formatted);
      } else {
        toast.error("Gagal memuat data hak akses.");
      }

      if (svcRes.ok) {
        const svcData = await svcRes.json();
        setServicesList(Array.isArray(svcData) ? svcData : svcData?.data ?? []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!roleLoading && role !== "super_admin") {
      toast.error("Akses ditolak! Halaman khusus Super Admin.");
      navigate({ to: "/admin" });
      return;
    }

    if (role === "super_admin") {
      loadData();
    }
  }, [role, roleLoading, navigate, loadData]);

  const dynamicRolesList = useMemo(() => {
    const baseRoles = [
      { id: "super_admin", name: "Super Admin", icon: <ShieldAlert className="h-4 w-4 text-destructive" />, desc: "Akses tanpa batas ke seluruh layanan dan pengaturan inti BPS." },
      { id: "operator", name: "Operator", icon: <Headset className="h-4 w-4 text-primary" />, desc: "Petugas garda depan yang merespons klien dan mengeksekusi reservasi." },
      { id: "user", name: "Pengguna Publik (User)", icon: <Users className="h-4 w-4 text-emerald-600" />, desc: "Warga sipil atau instansi pemohon layanan." }
    ];

    const adminRoles = servicesList.map((s) => ({
      id: `admin_${s.slug}`,
      name: `Admin ${s.name}`,
      icon: <ShieldCheck className="h-4 w-4 text-indigo-600" />,
      desc: `Administrator yang khusus mengawasi dan mengelola layanan ${s.name} (Data terfilter by slug).`
    }));

    return [...baseRoles, ...adminRoles];
  }, [servicesList]);

  const handleToggle = (targetRoleId: string, permKey: string, newValue: boolean) => {
    if (targetRoleId === "super_admin" && (permKey === "manage_roles" || permKey === "view_roles") && !newValue) {
      toast.error("Super Admin wajib memiliki hak mengelola Role!");
      return;
    }

    setPermissions((prev) => ({
      ...prev,
      [targetRoleId]: {
        ...(prev[targetRoleId] || {}),
        [permKey]: Boolean(newValue),
      },
    }));
  };

  const saveChanges = async () => {
    if (!user) return;
    setSaving(true);

    const allPermKeys = permissionGroups.flatMap((g) => g.permissions.map((p) => p.key));
    const roleIdsSet = new Set<string>([
      ...dynamicRolesList.map((r) => r.id),
      ...Object.keys(permissions),
    ]);

    const payload: { role: string; permission_key: string; is_enabled: boolean }[] = [];

    roleIdsSet.forEach((roleName) => {
      const rolePerms = permissions[roleName] || {};
      const keysToSave = Array.from(new Set([...allPermKeys, ...Object.keys(rolePerms)]));
      keysToSave.forEach((permKey) => {
        payload.push({
          role: roleName,
          permission_key: permKey,
          is_enabled: Boolean(rolePerms[permKey] ?? false),
        });
      });
    });

    try {
      const response = await fetch("http://localhost:8000/api/admin/roles/permissions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ permissions: payload }),
      });

      const errData = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(errData?.message || "Gagal menyimpan hak akses");
      }

      await loadData();
      toast.success("Pengaturan hak akses berhasil disimpan!");
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  if (roleLoading || role !== "super_admin") {
    return <div className="py-12 text-center text-sm text-muted-foreground">Memverifikasi otorisasi...</div>;
  }

  const renderPermissionGroups = (targetRoleId: string) => (
    <div className="space-y-6">
      {permissionGroups.map((group, idx) => (
        <Card key={idx} className={`border-border overflow-hidden ${targetRoleId === "super_admin" ? "border-destructive/10" : ""}`}>
          <div className={`p-3 border-b flex items-center gap-2 font-semibold ${targetRoleId === "super_admin" ? "bg-destructive/5 text-destructive" : "bg-muted/30 text-foreground"}`}>
            {group.icon} {group.module}
          </div>
          <div className="divide-y divide-border bg-card">
            {group.permissions.map((def) => (
              <div key={def.key} className="flex items-center justify-between p-4 hover:bg-accent/10 transition-colors">
                <div className="space-y-1 pr-6">
                  <Label className="text-sm font-medium cursor-pointer">{def.label}</Label>
                  <p className="text-xs text-muted-foreground leading-relaxed">{def.desc}</p>
                </div>
                <Switch
                  checked={Boolean(permissions[targetRoleId]?.[def.key] ?? false)}
                  onCheckedChange={(checked) => handleToggle(targetRoleId, def.key, checked)}
                  disabled={targetRoleId === "super_admin" && (def.key === "manage_roles" || def.key === "view_roles")}
                />
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sticky top-0 z-10 bg-background/80 backdrop-blur-md pb-4 pt-2 border-b border-border">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
            <Shield className="h-6 w-6 text-primary" />
            Pengaturan Hak Akses (Permissions)
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Tentukan otorisasi Create, Read, Update, Delete untuk tiap jabatan dalam sistem.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {editingRole && (
            <Button variant="outline" onClick={() => setEditingRole(null)} disabled={saving || loading}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Kembali
            </Button>
          )}
          <Button onClick={saveChanges} disabled={saving || loading} className="shrink-0 shadow-md">
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </Button>
        </div>
      </div>

      {loading ? (
        <Card className="p-12 text-center text-sm text-muted-foreground border-border">Menarik hierarki peran dan layanan...</Card>
      ) : (
        <>
          {!editingRole ? (
            <Card className="border-border overflow-hidden bg-card shadow-sm animate-in fade-in duration-300">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="h-12 px-4 text-center align-middle font-bold text-muted-foreground w-[80px]">No</th>
                      <th className="h-12 px-4 align-middle font-bold text-muted-foreground">Role / Jabatan</th>
                      <th className="h-12 px-4 align-middle font-bold text-muted-foreground text-right pr-6 w-[180px]">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {dynamicRolesList.map((r, index) => (
                      <tr key={r.id} className="hover:bg-muted/20 transition-colors">
                        <td className="p-4 text-center font-medium">{index + 1}</td>
                        <td className="p-4">
                          <div className="font-bold text-foreground flex items-center gap-2 text-base">
                            {r.icon} {r.name}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1.5 leading-relaxed pr-8">
                            {r.desc}
                          </div>
                        </td>
                        <td className="p-4 text-right pr-6">
                          <Button variant="outline" size="sm" onClick={() => setEditingRole({ id: r.id, name: r.name })}>
                            Edit Hak Akses
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <div className="space-y-6 animate-in slide-in-from-bottom-4 fade-in duration-300">
              <div className="flex items-center justify-between p-4 bg-muted/30 border border-border rounded-lg">
                <div>
                  <h2 className="text-lg font-bold flex items-center gap-2">
                    {editingRole.id === "super_admin" ? <ShieldAlert className="h-5 w-5 text-destructive" /> : <ShieldCheck className="h-5 w-5 text-primary" />}
                    Otorisasi Fitur: {editingRole.name}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-0.5">Nyalakan sakelar hijau untuk memberikan akses pada modul terkait.</p>
                </div>
              </div>

              {editingRole.id === "super_admin" && (
                <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md text-sm text-destructive font-medium flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  Peringatan: Berhati-hatilah mencabut hak akses dari Super Admin untuk menghindari terkuncinya sistem.
                </div>
              )}

              {renderPermissionGroups(editingRole.id)}
            </div>
          )}
        </>
      )}
    </div>
  );
}