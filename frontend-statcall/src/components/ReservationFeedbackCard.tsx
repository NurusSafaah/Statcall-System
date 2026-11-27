import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Star, CheckCircle2, Send } from "lucide-react";
import { toast } from "sonner";

export interface FeedbackData {
  id: number | string;
  reservation_id: number | string;
  user_id?: number | string;
  rating: number;
  testimony_user: string;
  created_at?: string;
}

interface ReservationFeedbackCardProps {
  reservationId: string | number;
  reservationStatus: string;
  userId: string | number | null | undefined;
  initialFeedback?: FeedbackData | null;
}

export function ReservationFeedbackCard({
  reservationId,
  reservationStatus,
  userId,
  initialFeedback = null,
}: ReservationFeedbackCardProps) {
  const [feedback, setFeedback] = useState<FeedbackData | null>(initialFeedback);
  const [loading, setLoading] = useState(!initialFeedback);
  const [submitting, setSubmitting] = useState(false);
  const [rating, setRating] = useState<number>(initialFeedback?.rating ?? 5);
  const [testimony, setTestimony] = useState<string>("");

  const isCompleted = String(reservationStatus || "").trim().toLowerCase() === "completed";

  useEffect(() => {
    if (initialFeedback) {
      setFeedback(initialFeedback);
      setLoading(false);
      return;
    }

    let active = true;

    const fetchExistingFeedback = async () => {
      setLoading(true);
      try {
        const res = await fetch(`http://localhost:8000/api/reservations/${reservationId}/feedback`, {
          headers: { Accept: "application/json" },
        });
        if (res.ok) {
          const data = await res.json();
          if (active && data?.feedback) {
            setFeedback(data.feedback);
          }
        }
      } catch (err) {
        console.error("Gagal memuat testimoni:", err);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    if (reservationId && isCompleted) {
      fetchExistingFeedback();
    } else {
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [reservationId, isCompleted, initialFeedback]);

  if (!isCompleted) {
    return null;
  }

  if (loading) {
    return (
      <Card className="border-border p-5 text-sm text-muted-foreground">
        Memuat status testimoni...
      </Card>
    );
  }

  if (feedback) {
    return (
      <Card className="border-emerald-200 bg-emerald-50/40 p-5 space-y-3">
        <div className="flex items-center gap-2 text-emerald-700 font-semibold">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <h3>Testimoni Anda Telah Terkirim</h3>
        </div>

        <div className="flex items-center gap-1" aria-label={`Rating ${feedback.rating} dari 5`}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              className={`h-4 w-4 ${
                star <= Number(feedback.rating)
                  ? "fill-amber-400 text-amber-400"
                  : "text-slate-300"
              }`}
            />
          ))}
          <span className="ml-1.5 text-xs font-medium text-slate-600">
            ({feedback.rating}/5)
          </span>
        </div>

        <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed bg-white p-3 rounded-md border border-emerald-100">
          {feedback.testimony_user}
        </p>
      </Card>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      toast.error("Sesi pengguna tidak ditemukan. Silakan login ulang.");
      return;
    }
    if (!testimony.trim()) {
      toast.error("Silakan tuliskan testimoni/ulasan Anda terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`http://localhost:8000/api/reservations/${reservationId}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          user_id: userId,
          rating,
          testimony_user: testimony.trim(),
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || "Gagal mengirim testimoni");
      }

      setFeedback(
        data?.feedback || {
          id: Date.now(),
          reservation_id: reservationId,
          user_id: userId,
          rating,
          testimony_user: testimony.trim(),
        }
      );
      setTestimony("");
      toast.success(data?.message || "Testimoni berhasil dikirim!");
    } catch (error: any) {
      toast.error(error.message || "Terjadi kesalahan saat mengirim testimoni");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="border-primary/25 bg-card p-5 shadow-sm">
      <h3 className="text-base font-bold text-foreground">Beri Penilaian & Testimoni</h3>
      <p className="text-xs text-muted-foreground mt-1">
        Reservasi telah selesai. Bagikan pengalaman Anda terhadap pelayanan yang diberikan.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="space-y-1.5">
          <Label className="text-xs">Rating Pelayanan</Label>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-1 rounded hover:bg-muted transition-colors"
                aria-label={`Pilih rating ${star}`}
              >
                <Star
                  className={`h-6 w-6 ${
                    star <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 text-xs font-medium text-muted-foreground">{rating} dari 5</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="testimony_user" className="text-xs">
            Ulasan / Testimoni <span className="text-destructive">*</span>
          </Label>
          <Textarea
            id="testimony_user"
            rows={4}
            placeholder="Tuliskan tanggapan atau kesan Anda terkait layanan ini..."
            value={testimony}
            onChange={(e) => setTestimony(e.target.value)}
            disabled={submitting}
          />
        </div>

        <Button type="submit" disabled={submitting || !testimony.trim()} className="w-full sm:w-auto">
          <Send className="mr-2 h-4 w-4" />
          {submitting ? "Mengirim..." : "Kirim Testimoni"}
        </Button>
      </form>
    </Card>
  );
}