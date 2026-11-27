import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { UserCircle, ShieldCheck, Save, Loader2, BadgeCheck, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/admin/profile")({
  head: () => ({ meta: [{ title: "Profil Saya — Panel BPS" }] }),
  component: AdminProfile,
});

function AdminProfile() {
  const { user, login } = useAuth(); // Kita panggil 'login' untuk meng-update state global
  const { role } = useRole();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  
  // 🛠️ FUNGSI BARU: Merapikan teks level_akses dari database Laravel menjadi Display Name
  // Contoh: "admin_statcall" -> "Admin Statcall", "super_admin" -> "Super Admin"
  const formatRoleName = (rawRole: string | null) => {
    if (!rawRole) return "Administrator";
    if (rawRole === "super_admin") return "Super Admin";
    if (rawRole === "operator") return "Operator";
    
    return rawRole
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };
  
  const roleDisplayName = formatRoleName(role);

  useEffect(() => {
    if (!user) return;
    
    setName(user.name || "");
    setEmail(user.email || "");
    setPhone(user.phone || "");
    
    const loadProfile = async () => {
      try {
        const response = await fetch(`http://localhost:8000/api/users/${user.id}`, {
          headers: { 'Accept': 'application/json' }
        });
        if (response.ok) {
          const data = await response.json();
          setName(data.name || "");
          setPhone(data.phone || "");
          setEmail(data.email || "");
        }
      } catch (error) {
        console.error("Gagal memuat profil terbaru:", error);
      } finally {
        setLoading(false);
      }
    };
    
    loadProfile();
  }, [user]);

  const handleSave = async () => {
    if (!user) {
      toast.error("Sesi tidak ditemukan. Silakan muat ulang halaman.");
      return;
    }

    if (!name.trim()) {
      toast.error("Nama wajib diisi.");
      return;
    }
    
    setSaving(true);
    try {
      const response = await fetch(`http://localhost:8000/api/users/${user.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim()
        })
      });

      if (!response.ok) throw new Error("Gagal menyimpan ke server");

      toast.success("Profil berhasil diperbarui!");
      // UPDATE STATE: Agar foto/nama admin di pojok kanan atas ikut berubah!
      login({ ...user, name: name.trim(), phone: phone.trim() });
      
    } catch (error: any) {
      toast.error("Gagal menyimpan: " + error.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-10 text-center animate-pulse text-muted-foreground">Memuat profil...</div>;

  return (
    <div className="max-w-5xl space-y-8 animate-in fade-in duration-700">
      <div className="grid gap-8 md:grid-cols-3">
        <Card className="p-6 text-center border-slate-200 shadow-sm bg-white">
          <div className="mx-auto h-24 w-24 rounded-full bg-slate-100 flex items-center justify-center mb-4 border border-slate-200">
            <UserCircle className="h-16 w-16 text-slate-300" />
          </div>
          <h3 className="font-bold text-slate-900">{name}</h3>
          
          <Badge className="mt-2 bg-primary/10 text-primary border-none font-bold tracking-tight px-3">
            {roleDisplayName}
          </Badge>
          
          <div className="mt-6 pt-6 border-t border-slate-100 space-y-3 text-left">
             <div className="flex items-center gap-2 text-xs text-muted-foreground">
               <ShieldCheck size={14} className="text-emerald-500" /> Status Akun: <span className="font-bold text-emerald-600">AKTIF</span>
             </div>
             <div className="flex items-center gap-2 text-xs text-muted-foreground">
               <MapPin size={14} /> Unit Kerja: <span className="font-bold">BPS Kota Surabaya</span>
             </div>
          </div>
        </Card>

        <Card className="md:col-span-2 p-6 border-slate-200 shadow-sm bg-white">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <BadgeCheck className="h-5 w-5 text-primary" />
            <h3 className="font-bold text-slate-800">Pengaturan Informasi Personal</h3>
          </div>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase text-slate-500 tracking-wider">Nama Lengkap</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="h-11" />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase text-slate-500 tracking-wider">Email Akun</Label>
              <Input value={email} readOnly className="bg-slate-50 opacity-70 h-11" />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase text-slate-500 tracking-wider">Nomor WhatsApp</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11" />
            </div>
            <div className="pt-4">
              <Button onClick={handleSave} disabled={saving} className="w-full h-11 font-bold">
                {saving ? <Loader2 className="animate-spin mr-2" /> : <Save className="mr-2 h-4 w-4" />} Simpan Perubahan
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}