import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { User, Mail, Phone, Save, Loader2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "Profil Saya — BPS Kota Surabaya" }] }),
  component: UserProfile,
});

function UserProfile() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const getSessionUser = () => {
    if (user) return user;
    try {
      const raw = localStorage.getItem("user_session");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const activeUser = getSessionUser();
  const activeUserId = activeUser?.id;

  useEffect(() => {
    if (!activeUser) return;

    setName(activeUser.name || "");
    setEmail(activeUser.email || "");
    setPhone(activeUser.phone || "");
  }, [activeUserId, activeUser?.email, activeUser?.name, activeUser?.phone]);

  useEffect(() => {
    if (!activeUserId) return;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const syncProfile = async () => {
      try {
        const response = await fetch(`http://localhost:8000/api/users/${activeUserId}`, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });

        if (response.ok) {
          const raw = await response.json();
          const profileData = raw?.user ?? raw?.data ?? raw;
          if (profileData) {
            if (profileData.name) setName(profileData.name);
            if (profileData.email) setEmail(profileData.email);
            if (profileData.phone !== undefined && profileData.phone !== null) {
              setPhone(profileData.phone);
            }
          }
        }
      } catch (error: any) {
        if (error?.name !== "AbortError") {
          console.error("Gagal memuat profil terbaru:", error);
        }
      } finally {
        clearTimeout(timeoutId);
      }
    };

    syncProfile();

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [activeUserId]);

  const handleSave = async () => {
    const currentUser = getSessionUser();
    if (!currentUser?.id) {
      toast.error("Sesi pengguna tidak ditemukan. Silakan masuk kembali.");
      return;
    }

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName || !trimmedPhone) {
      toast.error("Nama dan Nomor WhatsApp wajib diisi.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`http://localhost:8000/api/users/${currentUser.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          name: trimmedName,
          phone: trimmedPhone,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || data?.status === "error") {
        throw new Error(data?.message || "Gagal menyimpan ke database");
      }

      const updatedUser = {
        ...currentUser,
        ...(data?.user ?? data?.data ?? {}),
        name: trimmedName,
        phone: trimmedPhone,
      };

      localStorage.setItem("user_session", JSON.stringify(updatedUser));
      login(updatedUser);

      toast.success("Profil berhasil diperbarui!");
      navigate({ to: "/" });
    } catch (error: any) {
      toast.error("Gagal menyimpan: " + (error?.message || "Terjadi kesalahan"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col">
      <SiteHeader />

      <main className="container mx-auto max-w-2xl px-4 py-12 flex-1">
        <Button
          variant="ghost"
          onClick={() => window.history.back()}
          className="mb-6 hover:bg-transparent p-0 text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="mr-2 h-4 w-4" /> Kembali
        </Button>

        <Card className="border-slate-200 shadow-xl shadow-slate-200/50 bg-white overflow-hidden">
          <div className="h-2 bg-primary w-full" />
          <CardHeader className="space-y-1 py-8 text-center">
            <div className="mx-auto h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <User className="h-10 w-10 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold">Lengkapi Profil Anda</CardTitle>
            <CardDescription>
              Pastikan data Anda benar untuk mempermudah proses verifikasi layanan.
            </CardDescription>
          </CardHeader>

          <CardContent className="px-8 pb-10 space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-slate-500">Email (Google)</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <Input
                    value={email}
                    readOnly
                    className="pl-10 bg-slate-50 border-slate-200 text-slate-500 cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-slate-500">Nama Lengkap</Label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Masukkan nama sesuai identitas"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="pl-10 focus-visible:ring-primary"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-slate-500">Nomor WhatsApp</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <Input
                    type="tel"
                    placeholder="Contoh: 0812345678xx"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="pl-10 focus-visible:ring-primary"
                  />
                </div>
                <p className="text-[10px] text-muted-foreground italic">
                  - Operator akan mengirimkan link koordinasi melalui nomor ini.
                </p>
              </div>
            </div>

            <Button
              onClick={handleSave}
              disabled={saving}
              className="w-full h-12 text-md font-bold shadow-lg shadow-primary/20 transition-all hover:scale-[1.01]"
            >
              {saving ? (
                <Loader2 className="animate-spin mr-2 h-5 w-5" />
              ) : (
                <Save className="mr-2 h-5 w-5" />
              )}
              Simpan Profil Saya
            </Button>
          </CardContent>
        </Card>
      </main>
      <SiteFooter />
    </div>
  );
}