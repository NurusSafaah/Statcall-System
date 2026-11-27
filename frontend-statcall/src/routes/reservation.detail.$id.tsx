import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCheck,
  Mail,
  MapPin,
  Phone,
  Send,
  User as UserIcon,
  Video,
  BookOpen,
  XCircle,
  MessageSquareQuote,
} from "lucide-react";
import { useRole } from "@/hooks/use-role";
import { toast } from "sonner";
import { ReservationFeedbackCard, type FeedbackData } from "@/components/ReservationFeedbackCard";

export const Route = createFileRoute("/reservation/detail/$id")({
  head: () => ({ meta: [{ title: "Detail Reservasi — Layanan Statistik" }] }),
  component: DetailPage,
});

interface Reservation {
  id: string;
  user_id: string;
  operator_id?: string | null;
  status: string;
  department: string | null;
  purpose: string | null;
  reservation_date: string | null;
  metode: string | null;
  location: string | null;
  material: string | null;
  number_of_participants: number;
  dynamic_responses?: Record<string, any> | null;
  services: { name: string; slug: string } | null;
  cancel_reason?: string | null;
  cancelled_by?: string | null;
}

interface Assignment {
  id: string;
  admin_id: string | null;
  link_meeting: string | null;
  schedule_fix: string | null;
  status: string | null;
  created_at: string | null;
}

interface Message {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
  read_at: string | null;
}

interface Requester {
  name: string | null;
  email: string | null;
  phone: string | null;
}

const statusLabel: Record<string, string> = {
  pending: "Menunggu",
  process: "Diproses",
  on_going: "Berlangsung",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

function renderMessageWithLinks(content: string, isMine: boolean) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = content.split(urlRegex);

  return parts.map((part, index) => {
    if (/^https?:\/\/[^\s]+$/.test(part)) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline font-medium break-all ${
            isMine ? "text-sky-200 hover:text-white" : "text-blue-700 hover:text-blue-900"
          }`}
        >
          {part}
        </a>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

function DetailPage() {
  const { id } = Route.useParams();
  const { user, loading: authLoading } = useAuth();
  const { isOperator, isAnyAdmin } = useRole();
  const navigate = useNavigate();

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [initialFeedback, setInitialFeedback] = useState<FeedbackData | null>(null);
  const [partnerName, setPartnerName] = useState<string>("");
  const [requester, setRequester] = useState<Requester | null>(null);
  const [newMsg, setNewMsg] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/auth" });
  }, [user, authLoading, navigate]);

  const load = async () => {
    if (!user) return;
    try {
      const res = await fetch(`http://localhost:8000/api/reservations/${id}`, {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) return;
      const data = await res.json();

      const r = data?.reservation;
      if (r) {
        setReservation({
          ...r,
          id: String(r.id),
          user_id: String(r.user_id),
          operator_id: r.operator_id ? String(r.operator_id) : null,
          number_of_participants: Number(r.number_of_participants || 1),
          services: r.service || r.services || null,
        });
      }

      if (data?.assignment) {
        setAssignment({
          ...data.assignment,
          id: String(data.assignment.id ?? id),
          admin_id: data.assignment.admin_id ? String(data.assignment.admin_id) : null,
          link_meeting: data.assignment.link_meeting ?? null,
          schedule_fix: data.assignment.schedule_fix ?? null,
        });
      } else {
        setAssignment(null);
      }

      setMessages(
        Array.isArray(data?.messages)
          ? data.messages.map((m: any) => ({
              ...m,
              id: String(m.id),
              sender_id: String(m.sender_id),
            }))
          : []
      );

      setInitialFeedback(data?.feedback ?? null);
      setRequester(data?.profile || null);

      const serviceName = r?.service?.name || r?.services?.name;
      if (data?.assignment?.admin_id || r?.operator_id) {
        setPartnerName("Operator");
      } else if (serviceName) {
        setPartnerName(`Admin ${serviceName}`);
      } else {
        setPartnerName("Admin BPS");
      }
    } catch (err) {
      console.error("Gagal memuat detail reservasi:", err);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  const postChatMessage = async (content: string) => {
    if (!user) return;
    const res = await fetch(`http://localhost:8000/api/admin/reservations/${id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ sender_id: user.id, content }),
    });
    if (!res.ok) throw new Error("Gagal mengirim pesan");
    const created = await res.json();
    setMessages((prev) => [
      ...prev,
      {
        id: String(created.id ?? Date.now()),
        sender_id: String(user.id),
        content,
        created_at: created.created_at ?? new Date().toISOString(),
        read_at: null,
      },
    ]);
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newMsg.trim() ||
      !user ||
      reservation?.status === "cancelled" ||
      reservation?.status === "completed"
    ) {
      return;
    }
    const content = newMsg.trim();
    setNewMsg("");

    try {
      await postChatMessage(content);
    } catch (error: any) {
      toast.error(error.message || "Gagal mengirim pesan");
    }
  };

  const handleCancelReservation = async () => {
    const isOwner = String(user?.id) === String(reservation?.user_id);
    if (!isOwner) {
      toast.error("Pembatalan hanya dapat dilakukan oleh pemesan (masyarakat).");
      return;
    }

    if (!cancelReason.trim()) {
      toast.error("Alasan pembatalan wajib diisi!");
      return;
    }

    setIsCancelling(true);
    try {
      const res = await fetch(`http://localhost:8000/api/reservations/${id}/cancel`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          cancel_reason: cancelReason.trim(),
          cancelled_by: user?.id,
        }),
      });
      if (!res.ok) throw new Error("Gagal membatalkan reservasi");

      await postChatMessage(
        `⚠️ [SISTEM] Reservasi dibatalkan oleh pemesan.\nAlasan: "${cancelReason.trim()}"`
      );

      toast.success("Reservasi Anda telah dibatalkan.");
      setIsCancelDialogOpen(false);
      setCancelReason("");
      await load();
    } catch (err: any) {
      toast.error("Gagal membatalkan reservasi: " + err.message);
    } finally {
      setIsCancelling(false);
    }
  };

  if (!reservation) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <SiteHeader />
        <div className="flex-1 flex items-center justify-center text-muted-foreground">Memuat...</div>
      </div>
    );
  }

  const isViewerRequester = String(user?.id) === String(reservation.user_id);
  const isStaffView = !isViewerRequester && (isAnyAdmin || isOperator);

  const backTo = isAnyAdmin ? "/admin/reservations" : isOperator ? "/admin/history" : "/dashboard";
  const backLabel = isAnyAdmin ? "Daftar Reservasi" : isOperator ? "Riwayat Tugas" : "Dashboard";

  const isLocked = reservation.status === "cancelled" || reservation.status === "completed";
  const showChat = !isLocked;

  const canUserCancel =
    isViewerRequester && (reservation.status === "pending" || reservation.status === "process");

  const effectiveSchedule = assignment?.schedule_fix || reservation.reservation_date;
  const meetingUrl = assignment?.link_meeting?.trim() || "";
  const isOffline =
    reservation.metode?.toLowerCase() === "offline" || reservation.metode === "Luring";
  const showSessionCard = Boolean(assignment || reservation.operator_id || meetingUrl);

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col">
      <SiteHeader />
      <main className="container mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 flex-1">
        <div className="flex flex-wrap justify-between items-center gap-2 mb-6">
          <Button asChild variant="ghost" size="sm" className="bg-white border shadow-sm hover:bg-slate-100">
            <Link to={backTo}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {backLabel}
            </Link>
          </Button>

          {canUserCancel && (
            <Button
              variant="destructive"
              size="sm"
              className="bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 hover:text-red-700 shadow-sm"
              onClick={() => setIsCancelDialogOpen(true)}
            >
              <XCircle className="mr-2 h-4 w-4" /> Batalkan Reservasi
            </Button>
          )}
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-2">
            {isStaffView && requester && (
              <Card className="border-border p-5 bg-white shadow-sm">
                <div className="flex items-center gap-2">
                  <UserIcon className="h-4 w-4 text-primary" />
                  <h3 className="font-semibold text-foreground">Informasi Pemesan</h3>
                </div>
                <dl className="mt-3 space-y-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Nama</dt>
                    <dd className="text-foreground font-medium">{requester.name ?? "-"}</dd>
                  </div>
                  {requester.email && (
                    <div className="flex items-start gap-2">
                      <Mail className="mt-0.5 h-3.5 w-3.5 text-muted-foreground" />
                      <a href={`mailto:${requester.email}`} className="text-foreground hover:text-primary transition-colors">
                        {requester.email}
                      </a>
                    </div>
                  )}
                  {requester.phone && (
                    <div className="flex items-start gap-2">
                      <Phone className="mt-0.5 h-3.5 w-3.5 text-muted-foreground" />
                      <a href={`tel:${requester.phone}`} className="text-foreground hover:text-primary transition-colors">
                        {requester.phone}
                      </a>
                    </div>
                  )}
                </dl>
              </Card>
            )}

            <Card className="border-border p-5 bg-white shadow-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-primary">
                {reservation.services?.name}
              </div>
              <h1 className="mt-1 text-xl font-bold text-slate-800 leading-tight">{reservation.department}</h1>
              <Badge variant="outline" className="mt-2 bg-slate-50">
                {statusLabel[reservation.status] || reservation.status}
              </Badge>

              {reservation.status === "cancelled" && reservation.cancel_reason && (
                <div className="flex items-start gap-3 mt-4 p-3 bg-red-50 text-red-700 rounded-md border border-red-100">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-wider">Alasan Pembatalan</dt>
                    <dd className="mt-1 text-sm whitespace-pre-wrap leading-relaxed">{reservation.cancel_reason}</dd>
                  </div>
                </div>
              )}

              <dl className="mt-6 space-y-4 text-sm">
                {effectiveSchedule && (
                  <div className="flex items-start gap-3">
                    <CalendarDays className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Jadwal Pelaksanaan</dt>
                      <dd className="mt-1 text-slate-700 font-medium">
                        {new Date(effectiveSchedule).toLocaleString("id-ID", {
                          dateStyle: "full",
                          timeStyle: "short",
                        })}
                      </dd>
                    </div>
                  </div>
                )}
                {(reservation.metode || reservation.location) && (
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Metode / Lokasi</dt>
                      <dd className="mt-1 text-slate-700">
                        {reservation.metode || "-"}{" "}
                        {reservation.location && reservation.location !== "null"
                          ? `· ${reservation.location}`
                          : ""}
                      </dd>
                    </div>
                  </div>
                )}
                {reservation.material && (
                  <div className="flex items-start gap-3">
                    <BookOpen className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                    <div>
                      <dt className="text-xs font-medium text-slate-500">Materi / Kebutuhan</dt>
                      <dd className="mt-1 text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {reservation.material}
                      </dd>
                    </div>
                  </div>
                )}
              </dl>
            </Card>

            {showSessionCard && (
              <Card className="border-blue-200 bg-blue-50/50 p-5 shadow-sm">
                <h3 className="font-semibold text-blue-900">Sesi Layanan</h3>
                <p className="mt-1 text-xs text-blue-700/80">
                  Informasi jadwal pelaksanaan dan tautan ruang pertemuan daring.
                </p>

                {effectiveSchedule ? (
                  <div className="mt-4 flex items-start gap-2 text-sm bg-white p-3 rounded-md border border-blue-100">
                    <CalendarDays className="mt-0.5 h-4 w-4 text-blue-900 shrink-0" />
                    <div>
                      <dt className="text-[10px] font-bold text-blue-900 uppercase tracking-wider">
                        Jadwal Fix Pelaksanaan
                      </dt>
                      <dd className="text-slate-800 font-medium mt-1">
                        {new Date(effectiveSchedule).toLocaleString("id-ID", {
                          dateStyle: "full",
                          timeStyle: "short",
                        })}
                      </dd>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex items-start gap-2 text-sm bg-white/60 p-3 rounded-md border border-blue-100/50">
                    <CalendarDays className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                    <div>
                      <dt className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        Jadwal Fix Pelaksanaan
                      </dt>
                      <dd className="text-slate-500 font-medium mt-1">Belum ditetapkan</dd>
                    </div>
                  </div>
                )}

                {!isOffline && meetingUrl && (
                  <div className="mt-4 space-y-2">
                    <div className="bg-white p-3 rounded-md border border-blue-100 text-xs">
                      <div className="font-bold text-blue-900 uppercase tracking-wider text-[10px]">
                        Link Zoom / Meeting
                      </div>
                      <a
                        href={meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 block text-blue-700 underline break-all font-medium"
                      >
                        {meetingUrl}
                      </a>
                    </div>
                    <Button
                      asChild
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                      size="sm"
                    >
                      <a href={meetingUrl} target="_blank" rel="noopener noreferrer">
                        <Video className="mr-2 h-4 w-4" /> Buka Link Meeting
                      </a>
                    </Button>
                  </div>
                )}
              </Card>
            )}

            {isViewerRequester && reservation.status === "completed" && (
              <ReservationFeedbackCard
                reservationId={reservation.id}
                reservationStatus={reservation.status}
                userId={user?.id}
                initialFeedback={initialFeedback}
              />
            )}
          </div>

          <div className="lg:col-span-3">
            <Card className="flex h-[550px] flex-col border-border relative overflow-hidden bg-white shadow-sm">
              <div className="border-b border-slate-100 p-4 z-10 bg-white/95 backdrop-blur-sm">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Roomchat</div>
                <h2 className="mt-0.5 text-lg font-bold text-slate-800">
                  Chat dengan {partnerName || "..."}
                </h2>
              </div>

              {isLocked && (
                <div className="absolute inset-0 top-[88px] bg-white/60 backdrop-blur-[2px] z-20 flex items-center justify-center">
                  <div className="bg-white border border-slate-200 p-6 rounded-xl shadow-lg text-center max-w-sm mx-4">
                    <div className="mx-auto w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                      {reservation.status === "cancelled" ? (
                        <XCircle className="h-6 w-6 text-red-500" />
                      ) : (
                        <CheckCheck className="h-6 w-6 text-emerald-500" />
                      )}
                    </div>
                    <h3 className="font-bold text-slate-800 text-lg">
                      {reservation.status === "cancelled" ? "Layanan Dibatalkan" : "Layanan Selesai"}
                    </h3>
                    <p className="text-sm text-slate-500 mt-2">
                      Percakapan telah ditutup secara permanen dan diarsipkan dalam sistem.
                    </p>
                  </div>
                </div>
              )}

              <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5 pb-20 z-10 bg-slate-50/50">
                {messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center text-sm text-slate-400">
                    <MessageSquareQuote className="h-10 w-10 text-slate-200 mb-3" />
                    <p>Belum ada pesan. Mulai percakapan sekarang.</p>
                  </div>
                ) : (
                  messages.map((m, idx) => {
                    const mine = String(m.sender_id) === String(user?.id);
                    const prevMsg = idx > 0 ? messages[idx - 1] : null;
                    const showTime =
                      !prevMsg ||
                      new Date(m.created_at).getTime() - new Date(prevMsg.created_at).getTime() > 300000;

                    return (
                      <div key={m.id} className="flex flex-col">
                        {showTime && (
                          <div className="text-[10px] text-center text-slate-400 my-2 font-medium">
                            {new Date(m.created_at).toLocaleString("id-ID", {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        )}
                        <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                          <div
                            className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                              mine
                                ? "bg-blue-900 text-white rounded-tr-sm"
                                : "bg-white border border-slate-100 text-slate-800 rounded-tl-sm"
                            }`}
                          >
                            <div className="whitespace-pre-wrap break-words">
                              {renderMessageWithLinks(m.content, mine)}
                            </div>
                            <div
                              className={`mt-1.5 flex items-center gap-1 text-[10px] font-medium ${
                                mine ? "justify-end text-blue-100" : "text-slate-400"
                              }`}
                            >
                              <span>
                                {new Date(m.created_at).toLocaleTimeString("id-ID", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                              {mine &&
                                (m.read_at ? (
                                  <CheckCheck className="h-3.5 w-3.5 text-sky-200" aria-label="Dibaca" />
                                ) : (
                                  <Check className="h-3.5 w-3.5 opacity-70" aria-label="Terkirim" />
                                ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={sendMessage}
                className="flex gap-3 border-t border-slate-100 p-4 z-10 bg-white absolute bottom-0 left-0 right-0 shadow-[0_-4px_10px_-5px_rgba(0,0,0,0.05)]"
              >
                <Input
                  value={newMsg}
                  onChange={(e) => setNewMsg(e.target.value)}
                  placeholder="Ketik pesan Anda di sini..."
                  disabled={!showChat}
                  className="bg-slate-50 border-slate-200 focus-visible:ring-blue-500 rounded-full px-4"
                />
                <Button
                  type="submit"
                  size="icon"
                  className="rounded-full shrink-0 bg-blue-900 hover:bg-blue-950"
                  disabled={!showChat || !newMsg.trim()}
                >
                  <Send className="h-4 w-4 ml-1" />
                </Button>
              </form>
            </Card>
          </div>
        </div>
      </main>
      <SiteFooter />

      <Dialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <XCircle className="h-5 w-5" /> Batalkan Reservasi
            </DialogTitle>
            <DialogDescription className="pt-2 text-slate-600">
              Pembatalan hanya dapat dilakukan oleh pemesan apabila disertai alasan yang jelas.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="reason" className="text-sm font-semibold text-slate-800">
                Alasan Pembatalan <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="reason"
                placeholder="Tuliskan alasan pembatalan secara jelas..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="resize-none bg-slate-50 border-slate-200 focus-visible:ring-red-500"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter className="mt-2 gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setIsCancelDialogOpen(false)}
              disabled={isCancelling}
              className="border-slate-300 text-slate-700"
            >
              Kembali
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancelReservation}
              disabled={isCancelling || !cancelReason.trim()}
              className="bg-red-600 hover:bg-red-700"
            >
              {isCancelling ? "Memproses..." : "Ya, Batalkan Reservasi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}