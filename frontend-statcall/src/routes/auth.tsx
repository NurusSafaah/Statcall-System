import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import bpsLogo from "@/assets/bps-logo.png";
import { useAuth } from "@/hooks/use-auth";

declare global {
  interface Window {
    google?: any;
  }
}

const GOOGLE_CLIENT_ID =
  "245360927134-fbncqc9mr736r2k91s85upd85md5mvag.apps.googleusercontent.com";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: "login" | "register" } => ({
    mode: (s.mode as string) === "register" ? "register" : "login",
  }),
  head: () => ({ meta: [{ title: "Masuk / Daftar — Layanan Statistik" }] }),
  component: AuthPage,
});

const loginSchema = z.object({
  email: z.string().trim().email("Email tidak valid").max(255),
  password: z.string().min(1, "Password harus diisi").max(100),
});

const registerSchema = loginSchema.extend({
  name: z.string().trim().min(2, "Nama terlalu pendek").max(100),
  phone: z.string().trim().min(8, "Nomor tidak valid").max(20),
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const { login } = useAuth();

  const isRegister = mode === "register";
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  const completeGoogleLogin = async (credential: string) => {
    setLoading(true);
    try {
      const response = await fetch("http://localhost:8000/api/auth/google", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ credential }),
      });

      const data = await response.json();

      if (!response.ok || data.status === "error") {
        throw new Error(data.message || "Gagal masuk dengan Google");
      }

      localStorage.setItem("user_session", JSON.stringify(data.user));
      login(data.user, data.token);

      toast.success("Selamat datang, " + data.user.name + "!");

      if (!data.user.phone) {
        toast.info("Silakan lengkapi nomor WhatsApp Anda di halaman profil.");
        navigate({ to: "/profile" });
      } else {
        navigate({ to: "/dashboard" });
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const initGoogle = () => {
      if (cancelled || !window.google?.accounts?.id || !googleBtnRef.current) return;

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response: { credential?: string }) => {
          if (response?.credential) {
            completeGoogleLogin(response.credential);
          } else {
            toast.error("Tidak menerima kredensial dari Google.");
          }
        },
      });

      googleBtnRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        width: googleBtnRef.current.offsetWidth || 360,
        text: isRegister ? "signup_with" : "signin_with",
      });
    };

    const existingScript = document.getElementById("google-gis-script") as HTMLScriptElement | null;
    if (window.google?.accounts?.id) {
      initGoogle();
    } else if (!existingScript) {
      const script = document.createElement("script");
      script.id = "google-gis-script";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = initGoogle;
      document.body.appendChild(script);
    } else {
      existingScript.addEventListener("load", initGoogle);
    }

    return () => {
      cancelled = true;
      existingScript?.removeEventListener("load", initGoogle);
    };
  }, [isRegister]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isRegister) {
        const parsed = registerSchema.parse(form);

        const response = await fetch("http://localhost:8000/api/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            name: parsed.name,
            email: parsed.email,
            phone: parsed.phone,
            password: parsed.password,
          }),
        });

        const data = await response.json();

        if (!response.ok || data.status === "error") {
          throw new Error(data.message || "Gagal mendaftar");
        }

        toast.success("Pendaftaran berhasil! Silakan masuk.");
        navigate({ to: "/auth", search: { mode: "login" } });
      } else {
        const parsed = loginSchema.parse({ email: form.email, password: form.password });

        const response = await fetch("http://localhost:8000/api/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(parsed),
        });

        const data = await response.json();

        if (!response.ok || data.status === "error") {
          throw new Error(data.message || "Email atau password salah");
        }

        localStorage.setItem("user_session", JSON.stringify(data.user));
        login(data.user, data.token);

        toast.success("Selamat datang, " + data.user.name + "!");
        navigate({ to: "/dashboard" });
      }
    } catch (err) {
      const msg = err instanceof z.ZodError ? err.issues[0].message : (err as Error).message;
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-(image:--gradient-subtle) px-4 py-12">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-md bg-white p-1 shadow-sm">
            <img src={bpsLogo} alt="BPS Kota Surabaya" className="h-full w-full object-contain" />
          </div>
          <div className="text-left">
            <div className="text-base font-bold leading-tight text-foreground">BPS Kota Surabaya</div>
            <div className="text-xs text-muted-foreground">Reservasi Layanan Online</div>
          </div>
        </Link>
        <Card className="border-border p-6 shadow-(--shadow-card) sm:p-8">
          <h1 className="text-xl font-bold text-foreground">
            {isRegister ? "Daftar Akun Baru" : "Masuk ke Akun Anda"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isRegister
              ? "Lengkapi data berikut untuk mulai menggunakan layanan."
              : "Selamat datang kembali."}
          </p>

          <div className="mt-6 flex w-full justify-center">
            <div ref={googleBtnRef} className="w-full" />
          </div>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs uppercase tracking-wider text-muted-foreground">atau</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="name">Nama Lengkap</Label>
                  <Input
                    id="name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">No. WhatsApp</Label>
                  <Input
                    id="phone"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="08xxxxxxxxxx"
                    required
                  />
                </div>
              </>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Kata Sandi</Label>
              <Input
                id="password"
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Memproses..." : isRegister ? "Daftar" : "Masuk"}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {isRegister ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
            <Link
              to="/auth"
              search={{ mode: isRegister ? "login" : "register" }}
              className="font-medium text-primary hover:underline"
            >
              {isRegister ? "Masuk" : "Daftar di sini"}
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}