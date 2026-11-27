import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ArrowLeft,
  CalendarDays,
  CalendarClock,
  UserCog,
  Save,
  Send,
  XCircle,
  CheckCircle2,
  Video,
  MapPin,
  Target,
  BookOpen,
  ShieldAlert,
  Link as LinkIcon,
  Paperclip,
} from "lucide-react";
import { toast } from "sonner";
import { sendWAtoOperator } from "@/lib/whatsapp";
import { usePermissions } from "@/hooks/use-permissions";

export const Route = createFileRoute("/admin/reservations/$id")({
  head: () => ({ meta: [{ title: "Detail Reservasi — Panel BPS" }] }),
  component: AdminReservationDetail,
});

interface ServiceMeta {
  name: string;
  slug: string;
  form_schema?: any[] | string | null;
}

interface Reservation {
  id: string;
  user_id: string;
  status: string;
  department: string | null;
  purpose: string | null;
  reservation_date: string | null;
  metode: string | null;
  location: string | null;
  material: string | null;
  number_of_participants: number;
  operator_id: string | null;
  attachment_url?: string | null;
  dynamic_responses?: Record<string, any> | null;
  cancel_reason?: string | null;
  cancel_proof?: string | null;
  cancelled_by?: string | null;
  service?: ServiceMeta | null;
  services?: ServiceMeta | null;
}

interface Profile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

interface Operator {
  id?: string | number;
  user_id: string;
  name: string;
  email: string;
  is_on_duty?: boolean;
  team_name?: string | null;
}

interface Assignment {
  id: number;
  admin_id: string | null;
  link_meeting: string | null;
  schedule_fix: string | null;
  status: string | null;
  created_at: string;
}

interface Message {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
  read_at: string | null;
}

const statusOptions = [
  { value: "pending", label: "Menunggu" },
  { value: "process", label: "Diproses" },
  { value: "on_going", label: "Berlangsung" },
  { value: "completed", label: "Selesai" },
  { value: "cancelled", label: "Dibatalkan" },
];

function parseSchemaKeys(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => (typeof item === "string" ? item : item?.name))
      .filter((v): v is string => typeof v === "string" && v.length > 0);
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    try {
      const parsed = JSON.parse(raw);
      return parseSchemaKeys(parsed);
    } catch {
      return [];
    }
  }
  return [];
}

function toLocalDatetimeInput(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const normalized =
    dateStr.includes(" ") && !dateStr.includes("T") ? dateStr.replace(" ", "T") : dateStr;
  const dDate = new Date(normalized);
  if (Number.isNaN(dDate.getTime())) return "";
  return new Date(dDate.getTime() - dDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function isOnlineMethod(metode: string | null | undefined, location: string | null | undefined): boolean {
  const m = (metode || "").toLowerCase().trim();
  const loc = (location || "").toLowerCase().trim();

  if (m === "offline" || m === "luring") {
    return false;
  }
  if (
    m === "online" ||
    m === "daring" ||
    m.includes("online") ||
    m.includes("daring") ||
    m.includes("zoom") ||
    m.includes("meet") ||
    loc.includes("zoom") ||
    loc.includes("meet") ||
    loc.includes("daring") ||
    loc.includes("online")
  ) {
    return true;
  }
  return false;
}

function AdminReservationDetail() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const { role, isSuperAdmin, isAnyAdmin, isOperator, loading: roleLoading } = useRole();
  const navigate = useNavigate();
  const { hasPermission, loading: permLoading } = usePermissions();

  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [activeTeamName, setActiveTeamName] = useState<string | null>(null);
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMsg, setNewMsg] = useState("");
  const [statusVal, setStatusVal] = useState<string>("pending");
  const [opId, setOpId] = useState<string>("");
  const [meetingLink, setMeetingLink] = useState("");
  const [scheduleFix, setScheduleFix] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [staffMap, setStaffMap] = useState<Record<string, { name: string; role: string }>>({});
  const [masterRolesMap, setMasterRolesMap] = useState<Record<string, string>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const load = async () => {
    try {
      const response = await fetch(`http://localhost:8000/api/admin/reservations/${id}/detail`, {
        headers: { Accept: "application/json" },
      });

      if (!response.ok) throw new Error("Gagal mengambil detail reservasi");
      const data = await response.json();

      const r = data.reservation;
      if (!r) return;

      if (isOperator && String(r.operator_id) !== String(user?.id)) {
        toast.error("Akses ditolak. Anda tidak ditugaskan di sini.");
        navigate({ to: "/admin/reservations" });
        return;
      }

      const normalizedService: ServiceMeta | null = r.service || r.services || null;
      setReservation({
        ...r,
        id: String(r.id),
        user_id: String(r.user_id),
        operator_id: r.operator_id ? String(r.operator_id) : null,
        service: normalizedService,
        services: normalizedService,
      } as Reservation);
      setStatusVal(r.status ?? "pending");

      setMasterRolesMap(data.master_roles_map || {});
      setProfile(data.profile ? { ...data.profile, id: String(data.profile.id) } : null);
      setAssignment(
        data.assignment
          ? {
              ...data.assignment,
              admin_id: data.assignment.admin_id ? String(data.assignment.admin_id) : null,
            }
          : null
      );
      setActiveTeamName(data.active_team_on_duty?.name ?? null);
      setOperators(
        Array.isArray(data.available_operators)
          ? data.available_operators.map((op: any) => ({
              ...op,
              user_id: String(op.user_id ?? op.id),
            }))
          : []
      );
      setStaffMap(data.staff_map || {});
      setMessages(
        Array.isArray(data.messages)
          ? data.messages.map((m: any) => ({
              ...m,
              id: String(m.id),
              sender_id: String(m.sender_id),
            }))
          : []
      );

      const initialOpId = data.assignment?.admin_id ?? r.operator_id ?? "";
      setOpId(initialOpId ? String(initialOpId) : "");
      setMeetingLink(data.assignment?.link_meeting ?? "");

      const initialSchedule = data.assignment?.schedule_fix || r.reservation_date || null;
      setScheduleFix(toLocalDatetimeInput(initialSchedule));
    } catch (err) {
      console.error("Terjadi kesalahan saat memuat data:", err);
    }
  };

  useEffect(() => {
    if (!roleLoading) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, role, roleLoading, user, navigate, isOperator, isSuperAdmin]);

  if (!reservation || roleLoading || permLoading) {
    return <div className="py-12 text-center text-sm text-muted-foreground">Memuat detail...</div>;
  }

  const postMessageToRoom = async (content: string) => {
    if (!user) return;
    const response = await fetch(`http://localhost:8000/api/admin/reservations/${id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ sender_id: user.id, content }),
    });
    if (!response.ok) throw new Error("Gagal mengirim pesan");
    const savedMsg = await response.json();
    setMessages((prev) => [
      ...prev,
      {
        ...savedMsg,
        id: String(savedMsg.id ?? Date.now()),
        sender_id: String(savedMsg.sender_id ?? user.id),
      },
    ]);
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMsg.trim() || !user || statusVal === "cancelled" || statusVal === "completed") return;
    const content = newMsg.trim();
    setNewMsg("");

    try {
      await postMessageToRoom(content);
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const updateStatus = async (val: string) => {
    if (val === "cancelled") {
      toast.error("Pembatalan hanya dapat dilakukan oleh pemesan (masyarakat).");
      return;
    }

    if (!hasPermission("edit_reservations")) {
      toast.error("Akses Ditolak", {
        description: "Anda tidak memiliki izin untuk mengubah status reservasi.",
      });
      return;
    }

    setStatusVal(val);
    try {
      const response = await fetch(`http://localhost:8000/api/admin/reservations/${id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ status: val }),
      });
      if (!response.ok) throw new Error("Gagal memperbarui status");
      toast.success("Status diperbarui");
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const handleOfferScheduleInChat = () => {
    if (!scheduleFix) {
      toast.error("Pilih tanggal dan waktu tawaran jadwal terlebih dahulu.");
      return;
    }
    const formatted = new Date(scheduleFix).toLocaleString("id-ID", {
      dateStyle: "full",
      timeStyle: "short",
    });
    setNewMsg(`📅 Tawaran Pergantian Jadwal: ${formatted}. Apakah jadwal ini sudah sesuai?`);
    toast.info("Draf tawaran jadwal dimasukkan ke kolom chat. Klik kirim untuk merundingkan.");
  };

  const saveScheduleOnly = async () => {
    if (!reservation) return;
    if (!hasPermission("edit_reservations") && !hasPermission("assign_operator")) {
      toast.error("Anda tidak memiliki izin untuk mengganti jadwal.");
      return;
    }
    if (!scheduleFix) {
      toast.error("Pilih tanggal dan waktu jadwal terlebih dahulu.");
      return;
    }

    setSavingSchedule(true);
    try {
      const response = await fetch(`http://localhost:8000/api/admin/reservations/${id}/schedule`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          reservation_date: scheduleFix,
          schedule_fix: scheduleFix,
          status: statusVal === "pending" ? "process" : statusVal,
        }),
      });

      const errData = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(errData?.message || `HTTP ${response.status}: Gagal memperbarui jadwal`);
      }

      const formatted = new Date(scheduleFix).toLocaleString("id-ID", {
        dateStyle: "full",
        timeStyle: "short",
      });
      await postMessageToRoom(
        `✅ [JADWAL DIPERBARUI] Admin telah menetapkan jadwal resmi menjadi: ${formatted}.`
      );

      toast.success("Jadwal resmi berhasil diperbarui!");
      await load();
    } catch (error: any) {
      toast.error(error.message || "Gagal memperbarui jadwal");
    } finally {
      setSavingSchedule(false);
    }
  };

  const saveAssignment = async () => {
    if (!reservation) return;

    if (!isAnyAdmin || !hasPermission("assign_operator")) {
      toast.error("Akses Ditolak", {
        description: "Hak akses Tugaskan Operator (assign_operator) sedang dinonaktifkan.",
      });
      return;
    }

    if (!opId) {
      toast.error("Pilih operator terlebih dahulu");
      return;
    }
    setSaving(true);

    try {
      const online = isOnlineMethod(reservation.metode, reservation.location);
      const finalLinkMeeting = online ? meetingLink.trim() || null : null;

      const payload = {
        admin_id: opId,
        link_meeting: finalLinkMeeting,
        schedule_fix: scheduleFix || null,
      };

      const response = await fetch(`http://localhost:8000/api/admin/reservations/${id}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });

      const errData = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(errData?.message || `HTTP ${response.status}: Gagal menyimpan penugasan`);
      }

      setSaving(false);
      toast.success("Penugasan operator tersimpan");

      const assignedOp = operators.find((o) => String(o.user_id) === String(opId));
      await postMessageToRoom(
        `👤 [PENUGASAN OPERATOR] Petugas ${assignedOp?.name || "Operator"} telah ditugaskan untuk menangani layanan ini.${
          finalLinkMeeting ? `\n🔗 Link Meeting: ${finalLinkMeeting}` : ""
        }`
      );

      const opDataResponse = await fetch(`http://localhost:8000/api/users/${opId}`, {
        headers: { Accept: "application/json" },
      });
      if (opDataResponse.ok) {
        const opData = await opDataResponse.json();
        if (opData?.phone) {
          const baseUrl = window.location.origin;
          const detailUrl = `${baseUrl}/admin/reservations/${id}`;
          await sendWAtoOperator(
            opData.phone,
            `👨‍💻 *Tugas Baru Layanan ${reservation.services?.name}!*\n\n` +
              `🏢 *Instansi:* ${reservation.department}\n` +
              `🗓 *Jadwal:* ${
                scheduleFix
                  ? new Date(scheduleFix).toLocaleString("id-ID", {
                      dateStyle: "full",
                      timeStyle: "short",
                    })
                  : "Belum ditentukan"
              }\n` +
              `📍 *Metode:* ${reservation.metode?.toUpperCase() || "-"} ${
                reservation.location ? `(${reservation.location})` : ""
              }\n\n` +
              `👉 *Klik di sini untuk melihat detail:* ${detailUrl}`
          );
        }
      }

      await load();
    } catch (error: any) {
      toast.error(error.message);
      setSaving(false);
    }
  };

  const isCancelled = statusVal === "cancelled";
  const isCompleted = statusVal === "completed";
  const isLocked = isCancelled || isCompleted;

  const serviceMeta = reservation.services || reservation.service;
  const schemaKeys = parseSchemaKeys(serviceMeta?.form_schema);
  const hasScheduling =
    schemaKeys.includes("reservation_date") ||
    schemaKeys.includes("scheduling") ||
    Boolean(reservation.reservation_date) ||
    Boolean(assignment?.schedule_fix);

  // 1. Form penugasan operator hanya untuk yang menyalakan assign_operator
  const canAssignOperator = isAnyAdmin && hasPermission("assign_operator");

  // 2. Form jadwal fix / ganti harus selalu ada untuk admin yang mengelola reservasi/jadwal
  const canManageSchedule =
    isAnyAdmin && (hasPermission("edit_reservations") || hasPermission("assign_operator"));

  // 3. Form link zoom ada apabila metodenya daring atau online
  const isOnline = isOnlineMethod(reservation.metode, reservation.location);
  const showMeetingLinkInput = canAssignOperator && isOnline;

  const assignedOperatorName =
    operators.find((op) => String(op.user_id) === String(opId))?.name || "Belum ada operator";

  const visibleMessages = messages.filter((msg) => {
    const isPemesan = String(msg.sender_id) === String(profile?.id);
    if (isOperator) {
      if (!assignment?.created_at) return false;
      if (new Date(msg.created_at).getTime() < new Date(assignment.created_at).getTime()) return false;
      return String(msg.sender_id) === String(user?.id) || isPemesan;
    }
    return true;
  });

  const availableStatusOptions = statusOptions.filter((o) => {
    if (o.value === "cancelled") return statusVal === "cancelled";
    return hasPermission("edit_reservations") || o.value === statusVal;
  });

  const effectiveSchedule = assignment?.schedule_fix || reservation.reservation_date;

  return (
    <div>
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link to="/admin/reservations">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Kembali
        </Link>
      </Button>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <Card className={`border-border p-5 ${isCancelled ? "border-destructive/30 bg-destructive/5" : ""}`}>
            <div className="text-xs font-medium uppercase tracking-wider text-primary">
              {serviceMeta?.name}
            </div>
            <h1 className="mt-1 text-xl font-bold text-foreground">{reservation.department ?? "-"}</h1>
            <div className="mt-4">
              <Label className="text-xs text-muted-foreground">Status Pengerjaan</Label>
              <Select
                value={statusVal}
                onValueChange={updateStatus}
                disabled={isLocked || !hasPermission("edit_reservations")}
              >
                <SelectTrigger
                  className={`mt-1 ${
                    isCancelled ? "bg-destructive/10 text-destructive border-destructive/20 font-semibold" : ""
                  } ${isCompleted ? "bg-success/10 text-success border-success/20 font-semibold" : ""}`}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableStatusOptions.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isCancelled && reservation.cancel_reason && (
              <div className="mt-4 p-3 bg-red-50 text-red-700 rounded-md border border-red-100 flex items-start gap-3">
                <XCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <div className="flex-1 space-y-1">
                  <dt className="text-[10px] font-bold uppercase tracking-wider">Alasan Pembatalan</dt>
                  <dd className="text-sm whitespace-pre-wrap leading-relaxed">{reservation.cancel_reason}</dd>
                  {reservation.cancel_proof && (
                    <dd className="text-xs mt-2">
                      <a
                        href={reservation.cancel_proof}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-red-900 font-medium flex items-center gap-1"
                      >
                        <LinkIcon className="h-3 w-3" /> Lihat Bukti Lampiran
                      </a>
                    </dd>
                  )}
                </div>
              </div>
            )}

            <dl className="mt-6 space-y-4 text-sm">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Akun Pemesan
                </dt>
                <dd className="text-foreground font-medium mt-0.5">{profile?.name ?? "-"}</dd>
                <dd className="text-xs text-muted-foreground">{profile?.email}</dd>
              </div>

              {reservation.purpose && reservation.purpose !== "research" && (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Target className="h-3.5 w-3.5" /> Tujuan Penggunaan
                  </dt>
                  <dd className="text-foreground font-medium mt-0.5">{reservation.purpose}</dd>
                </div>
              )}

              {reservation.material && reservation.material !== "-" && (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5" /> Materi / Topik / Permasalahan
                  </dt>
                  <dd className="text-foreground mt-1 whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-sm">
                    {reservation.material}
                  </dd>
                </div>
              )}

              {reservation.attachment_url && (
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Paperclip className="h-3.5 w-3.5" /> Lampiran Bukti
                  </dt>
                  <dd className="mt-1 text-blue-600 hover:underline">
                    <a href={reservation.attachment_url} target="_blank" rel="noopener noreferrer">
                      Buka Dokumen / Link
                    </a>
                  </dd>
                </div>
              )}

              {reservation.dynamic_responses &&
                Object.entries(reservation.dynamic_responses).map(([key, val]) => (
                  <div key={key}>
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {key.replace(/_/g, " ")}
                    </dt>
                    <dd className="text-foreground font-medium mt-0.5">{String(val)}</dd>
                  </div>
                ))}

              {hasScheduling && (
                <>
                  <div className="pt-2 border-t border-slate-100">
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5" /> Jadwal Pelaksanaan
                    </dt>
                    <dd className="text-foreground font-medium mt-0.5">
                      {effectiveSchedule
                        ? new Date(effectiveSchedule).toLocaleString("id-ID", {
                            dateStyle: "full",
                            timeStyle: "short",
                          })
                        : "-"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" /> Metode & Lokasi / Peserta
                    </dt>
                    <dd className="text-foreground font-medium mt-0.5 capitalize">
                      {reservation.metode || "-"}{" "}
                      {reservation.location && reservation.location !== "null"
                        ? ` — ${reservation.location}`
                        : ""}{" "}
                      ({reservation.number_of_participants} Peserta)
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </Card>

          {!isLocked && isAnyAdmin && (canAssignOperator || canManageSchedule) && (
            <Card className="border-primary/30 bg-accent/30 p-5">
              <div className="flex items-center gap-2">
                <UserCog className="h-4 w-4 text-primary" />
                <h3 className="font-semibold text-foreground">
                  {canAssignOperator ? "Penugasan Operator & Jadwal" : "Jadwal Pelaksanaan"}
                </h3>
              </div>

              <div className="mt-4 space-y-4">
                {canAssignOperator && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label className="text-xs">
                        Pilih Operator <span className="text-destructive">*</span>
                      </Label>
                      {activeTeamName && (
                        <span className="text-[11px] font-semibold text-primary">
                          Tim Bertugas: {activeTeamName}
                        </span>
                      )}
                    </div>
                    <Select value={opId} onValueChange={setOpId}>
                      <SelectTrigger className={operators.length === 0 ? "border-red-300 text-red-500" : ""}>
                        <SelectValue
                          placeholder={
                            operators.length === 0
                              ? "Belum ada operator pada jadwal tim minggu ini"
                              : "Pilih operator tim bertugas"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {operators.map((o) => (
                          <SelectItem key={o.user_id} value={String(o.user_id)}>
                            {o.name}
                            {o.is_on_duty === false ? " (Di luar tim minggu ini)" : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {operators.length === 0 && (
                      <p className="text-[11px] text-destructive">
                        Atur jadwal rotasi tim mingguan terlebih dahulu di menu Operator.
                      </p>
                    )}
                  </div>
                )}

                {canManageSchedule && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Jadwal Pelaksanaan (Fix / Ganti Jadwal)</Label>
                    <Input
                      type="datetime-local"
                      value={scheduleFix}
                      onChange={(e) => setScheduleFix(e.target.value)}
                    />
                    <div className="flex gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1 text-xs"
                        onClick={handleOfferScheduleInChat}
                        disabled={!scheduleFix}
                      >
                        <CalendarClock className="mr-1.5 h-3.5 w-3.5" /> Tawarkan di Chat
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="flex-1 text-xs"
                        onClick={saveScheduleOnly}
                        disabled={savingSchedule || !scheduleFix}
                      >
                        {savingSchedule ? "Menyimpan..." : "Ganti Jadwal"}
                      </Button>
                    </div>
                  </div>
                )}

                {showMeetingLinkInput && (
                  <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-300">
                    <Label className="text-xs">Link Zoom / Meeting (Daring / Online)</Label>
                    <Input
                      type="url"
                      placeholder="https://zoom.us/j/..."
                      value={meetingLink}
                      onChange={(e) => setMeetingLink(e.target.value)}
                    />
                  </div>
                )}

                {canAssignOperator && (
                  <Button
                    onClick={saveAssignment}
                    disabled={saving || operators.length === 0}
                    className="w-full mt-2"
                  >
                    <Save className="mr-2 h-4 w-4" />
                    {saving ? "Menyimpan..." : "Tugaskan Operator"}
                  </Button>
                )}
              </div>
            </Card>
          )}

          {!isLocked && isAnyAdmin && !canAssignOperator && !canManageSchedule && (
            <Card className="border-border bg-white p-5">
              <div className="space-y-3">
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Operator Bertugas</p>
                  <p className="font-semibold text-primary">{assignedOperatorName}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase font-bold text-slate-400">Jadwal Fix</p>
                  <p className="text-sm">
                    {assignment?.schedule_fix
                      ? new Date(assignment.schedule_fix).toLocaleString("id-ID", {
                          dateStyle: "full",
                          timeStyle: "short",
                        })
                      : "Belum dijadwalkan"}
                  </p>
                </div>
                {assignment?.link_meeting && isOnline && (
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-400">Link Meeting</p>
                    <a
                      href={assignment.link_meeting}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-500 hover:underline truncate block"
                    >
                      {assignment.link_meeting}
                    </a>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 text-amber-600 font-bold text-[10px] uppercase tracking-wider">
                  <ShieldAlert size={12} /> Mode Pengawas (View Only)
                </div>
              </div>
            </Card>
          )}

          {isOperator && assignment && !isLocked && (
            <Card className="border-primary/20 bg-primary/5 p-5">
              <h3 className="font-semibold text-foreground text-base">Sesi Pelaksanaan</h3>
              <p className="mt-1 text-xs text-muted-foreground mb-4">
                Anda ditugaskan sebagai operator untuk layanan ini.
              </p>
              <div className="space-y-4">
                {assignment.schedule_fix ? (
                  <div className="flex items-start gap-3 text-sm">
                    <CalendarDays className="mt-0.5 h-5 w-5 text-primary" />
                    <div>
                      <dt className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        Jadwal Fix Pelaksanaan
                      </dt>
                      <dd className="text-foreground font-medium mt-0.5">
                        {new Date(assignment.schedule_fix).toLocaleString("id-ID", {
                          dateStyle: "full",
                          timeStyle: "short",
                        })}
                      </dd>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3 text-sm opacity-50">
                    <CalendarDays className="mt-0.5 h-5 w-5 text-muted-foreground" />
                    <div>
                      <dt className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        Jadwal Fix Pelaksanaan
                      </dt>
                      <dd className="text-foreground font-medium mt-0.5">Belum ditentukan</dd>
                    </div>
                  </div>
                )}
                {assignment.link_meeting && isOnline && (
                  <Button asChild className="w-full mt-2" size="sm">
                    <a href={assignment.link_meeting} target="_blank" rel="noopener noreferrer">
                      <Video className="mr-2 h-4 w-4" /> Buka Link Meeting
                    </a>
                  </Button>
                )}
              </div>
            </Card>
          )}
        </div>

        <div className="lg:col-span-2">
          <Card className="flex h-[550px] flex-col border-border relative overflow-hidden bg-white shadow-sm">
            <div className="border-b border-border p-4 z-10 bg-white/95 backdrop-blur-sm shadow-sm">
              <h2 className="font-bold text-slate-800">Chat dengan {profile?.name ?? "Pengguna"}</h2>
            </div>

            {isLocked && (
              <div className="absolute inset-0 top-14 bg-white/60 backdrop-blur-sm z-20 flex items-center justify-center">
                <div
                  className={`bg-white border p-6 rounded-2xl shadow-xl text-center max-w-sm ${
                    isCancelled ? "border-destructive/20" : "border-success/20"
                  }`}
                >
                  {isCancelled ? (
                    <>
                      <XCircle className="h-12 w-12 text-destructive mx-auto mb-3" />
                      <h3 className="font-extrabold text-foreground text-xl">Layanan Dibatalkan</h3>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-12 w-12 text-success mx-auto mb-3" />
                      <h3 className="font-extrabold text-foreground text-xl">Layanan Selesai</h3>
                    </>
                  )}
                  <p className="text-sm text-slate-500 mt-2 font-medium">
                    Percakapan ini telah ditutup secara permanen dan diarsipkan dalam sistem.
                  </p>
                </div>
              </div>
            )}

            <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto p-5 pb-24 z-10 bg-slate-50/50">
              {visibleMessages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-sm text-slate-400">
                  <span className="bg-slate-200/50 p-4 rounded-full mb-3">
                    <Send className="h-6 w-6 text-slate-400" />
                  </span>
                  Belum ada percakapan. Mulai kirim pesan!
                </div>
              ) : (
                visibleMessages.map((msg) => {
                  const isMe = String(msg.sender_id) === String(user?.id);
                  const isPemesan = String(msg.sender_id) === String(profile?.id);

                  let senderLabel = "Saya";
                  if (!isMe) {
                    if (isPemesan) {
                      senderLabel = profile?.name ?? "Pemesan";
                    } else {
                      const staffInfo = staffMap[msg.sender_id];
                      if (staffInfo) {
                        const roleDisplay = masterRolesMap[staffInfo.role] || "Admin";
                        senderLabel = `${staffInfo.name} (${roleDisplay})`;
                      } else {
                        senderLabel = "Petugas BPS";
                      }
                    }
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isMe ? "items-end" : "items-start"
                      } animate-in fade-in slide-in-from-bottom-2 duration-300`}
                    >
                      {!isMe && (
                        <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 ml-1 mb-1">
                          {senderLabel}
                        </span>
                      )}

                      <div
                        className={`rounded-2xl px-4 py-2.5 max-w-[85%] shadow-sm ${
                          isMe
                            ? "bg-primary text-white rounded-br-none"
                            : "bg-white border border-slate-100 text-slate-700 rounded-bl-none"
                        }`}
                      >
                        <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                        <span
                          className={`text-[9px] mt-1.5 block font-medium ${
                            isMe ? "text-primary-foreground/70 text-right" : "text-slate-400 text-left"
                          }`}
                        >
                          {new Date(msg.created_at).toLocaleTimeString("id-ID", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={sendMessage}
              className="p-4 border-t border-slate-100 flex gap-3 bg-white z-10 absolute bottom-0 left-0 right-0 shadow-[0_-4px_15px_-5px_rgba(0,0,0,0.05)]"
            >
              <Input
                value={newMsg}
                onChange={(e) => setNewMsg(e.target.value)}
                placeholder="Ketik pesan Anda di sini..."
                disabled={isLocked}
                className="rounded-full bg-slate-50 border-slate-200 h-11 px-5 focus-visible:ring-primary/20"
              />
              <Button
                type="submit"
                disabled={isLocked || !newMsg.trim()}
                className="rounded-full h-11 w-11 p-0 shrink-0 shadow-md shadow-primary/20"
              >
                <Send className="h-4 w-4 ml-0.5" />
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}