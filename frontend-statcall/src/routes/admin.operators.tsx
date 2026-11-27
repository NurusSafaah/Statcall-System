import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Users,
  Headset,
  CalendarDays,
  Loader2,
  Plus,
  Trash2,
  UserPlus,
  ChevronRight
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePermissions } from "@/hooks/use-permissions";

export const Route = createFileRoute("/admin/operators")({
  head: () => ({ meta: [{ title: "Manajemen Tim & Jadwal — Panel Admin" }] }),
  component: AdminOperators,
});

interface Team {
  id: string;
  name: string;
  members: { user_id: string; name: string; email: string }[];
}

function AdminOperators() {
  const { user } = useAuth();
  const { role, loading: roleLoading } = useRole();
  const navigate = useNavigate();
  const { hasPermission, loading: permsLoading } = usePermissions();

  const [teams, setTeams] = useState<Team[]>([]);
  const [allOperators, setAllOperators] = useState<any[]>([]);
  const [currentTeamOnDuty, setCurrentTeamOnDuty] = useState<Team | null>(null);
  const [loading, setLoading] = useState(true);

  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isTeamDialogOpen, setIsTeamDialogOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [selectedTeamId, setSelectedTeamId] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const currentMonday = new Date(d.setDate(diff)).toISOString().split("T")[0];

  useEffect(() => {
    if (roleLoading || permsLoading) return;

    if (!hasPermission("view_operator")) {
      toast.error("Akses Ditolak.");
      navigate({ to: "/admin" });
    }
  }, [role, roleLoading, permsLoading, hasPermission, navigate]);

  const loadData = async () => {
    setLoading(true);
    try {
      const url = new URL("http://localhost:8000/api/admin/teams-schedule");
      url.searchParams.append("week_start", currentMonday);

      const response = await fetch(url.toString(), { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Gagal mengambil data operator dari server");

      const result = await response.json();

      setTeams(result.teams || []);
      setAllOperators(result.available_operators || []);
      setCurrentTeamOnDuty(result.current_team_on_duty || null);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (roleLoading || permsLoading) return;
    if (hasPermission("view_operator")) {
      loadData();
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleLoading, permsLoading, role]);

  const saveWeeklySchedule = async () => {
    if (!hasPermission("edit_operator")) {
      toast.error("Akses ditolak: Anda tidak memiliki izin untuk mengubah jadwal.");
      return;
    }

    if (!selectedTeamId) return;
    setSaving(true);
    try {
      const response = await fetch("http://localhost:8000/api/admin/operator-schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ week_start: currentMonday, team_id: selectedTeamId }),
      });
      if (!response.ok) throw new Error("Gagal menyimpan jadwal");

      toast.success("Jadwal tim berhasil diperbarui");
      setIsScheduleOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const createTeam = async () => {
    if (!hasPermission("create_operator")) {
      toast.error("Akses ditolak: Anda tidak memiliki izin untuk membuat tim baru.");
      return;
    }

    if (!newTeamName.trim()) return;
    try {
      const response = await fetch("http://localhost:8000/api/admin/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ name: newTeamName.trim() }),
      });
      if (!response.ok) throw new Error("Gagal membuat tim");

      toast.success("Tim baru berhasil dibuat");
      setNewTeamName("");
      setIsTeamDialogOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteTeam = async (id: string) => {
    if (!hasPermission("delete_operator")) {
      toast.error("Akses ditolak: Anda tidak memiliki izin untuk membubarkan tim.");
      return;
    }

    if (!confirm("Hapus tim ini dan semua riwayat jadwalnya?")) return;
    try {
      const response = await fetch(`http://localhost:8000/api/admin/teams/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Gagal menghapus tim");
      loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const addMember = async (teamId: string, userId: string) => {
    if (!hasPermission("create_operator")) {
      toast.error("Akses ditolak: Anda tidak memiliki izin untuk menambah anggota.");
      return;
    }
    try {
      const response = await fetch(`http://localhost:8000/api/admin/teams/${teamId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ user_id: userId }),
      });
      if (!response.ok) throw new Error("Operator mungkin sudah terdaftar atau terjadi kesalahan");
      loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const removeMember = async (teamId: string, userId: string) => {
    if (!hasPermission("delete_operator")) {
      toast.error("Akses ditolak: Anda tidak memiliki izin untuk mengeluarkan anggota.");
      return;
    }
    try {
      const response = await fetch(`http://localhost:8000/api/admin/teams/${teamId}/members/${userId}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Gagal menghapus anggota");
      loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  if (roleLoading || permsLoading || (loading && teams.length === 0)) {
    return (
      <div className="p-12 text-center italic text-muted-foreground">
        Menyiapkan manajemen tim...
      </div>
    );
  }

  if (!hasPermission("view_operator")) return null;

  return (
    <div className="space-y-8 p-2 animate-in fade-in duration-500">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b pb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-900">
            <Headset className="text-primary h-6 w-6" /> Rotasi Tim Operator
          </h1>
          <p className="text-sm text-muted-foreground">Atur pembagian tugas tim mingguan secara adil.</p>
        </div>
        <div className="flex gap-2">
          {hasPermission("create_operator") && (
            <Button variant="outline" onClick={() => setIsTeamDialogOpen(true)} className="gap-2 font-bold">
              <Plus className="h-4 w-4" /> Tim Baru
            </Button>
          )}

          {hasPermission("edit_operator") && (
            <Button onClick={() => setIsScheduleOpen(true)} className="gap-2 font-bold shadow-md shadow-primary/20">
              <CalendarDays className="h-4 w-4" /> Atur Jadwal
            </Button>
          )}
        </div>
      </div>

      <section>
        <h2 className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-slate-400 mb-4">
          Tim Bertugas Saat Ini
        </h2>
        {currentTeamOnDuty ? (
          <Card className="p-6 border-l-4 border-primary bg-white shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between relative z-10">
              <div>
                <Badge className="mb-2 bg-emerald-500">SEDANG BERTUGAS</Badge>
                <h3 className="text-xl font-bold text-slate-900">{currentTeamOnDuty.name}</h3>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold text-slate-400 uppercase">Total Petugas</p>
                <p className="text-xl font-black text-primary">{currentTeamOnDuty.members.length} Orang</p>
              </div>
            </div>
          </Card>
        ) : (
          <Card className="p-10 text-center border-2 border-dashed text-muted-foreground">
            Belum ada tim yang dijadwalkan untuk minggu ini.
          </Card>
        )}
      </section>

      <section>
        <h2 className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-slate-400 mb-4">
          Manajemen Koleksi Tim
        </h2>
        <Tabs defaultValue={teams[0]?.id} className="w-full">
          <TabsList className="bg-slate-200/50 p-1 flex-wrap h-auto mb-6">
            {teams.map((t) => (
              <TabsTrigger key={t.id} value={t.id} className="font-bold px-6">
                {t.name}
              </TabsTrigger>
            ))}
          </TabsList>

          {teams.map((t) => (
            <TabsContent key={t.id} value={t.id} className="grid gap-6 md:grid-cols-2">
              <Card className="p-5 space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <h3 className="font-bold text-slate-800">Anggota {t.name}</h3>

                  {hasPermission("delete_operator") && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteTeam(t.id)}
                      className="text-red-500 hover:bg-red-50 h-7 text-xs"
                    >
                      Bubarkan Tim
                    </Button>
                  )}
                </div>
                <div className="space-y-2">
                  {t.members.length === 0 && (
                    <p className="text-center py-8 text-xs text-muted-foreground">
                      Belum ada anggota di tim ini.
                    </p>
                  )}
                  {t.members.map((m) => (
                    <div
                      key={m.user_id}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/30 group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px]">
                          {m.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-700">{m.name}</p>
                          <p className="text-[10px] text-slate-400">{m.email}</p>
                        </div>
                      </div>

                      {hasPermission("delete_operator") && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-slate-400 hover:text-red-500"
                          onClick={() => removeMember(t.id, m.user_id)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5 border-dashed bg-transparent border-2">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <UserPlus size={16} className="text-primary" /> Tambah ke {t.name}
                </h3>
                <div className="grid gap-2 max-h-[300px] overflow-y-auto pr-2">
                  {allOperators
                    .filter((op) => !t.members.find((m) => m.user_id === op.id))
                    .map((op) => (
                      <div
                        key={op.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200 shadow-sm"
                      >
                        <span className="text-xs font-bold text-slate-600">{op.name}</span>

                        {hasPermission("create_operator") && (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="h-7 text-[10px] font-bold"
                            onClick={() => addMember(t.id, op.id)}
                          >
                            MASUKKAN
                          </Button>
                        )}
                        {!hasPermission("create_operator") && (
                          <span className="text-[10px] text-slate-400 italic">Tidak ada akses</span>
                        )}
                      </div>
                    ))}
                </div>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      </section>

      <Dialog open={isScheduleOpen} onOpenChange={setIsScheduleOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>Jadwalkan Tim Bertugas</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <Select value={selectedTeamId} onValueChange={setSelectedTeamId}>
              <SelectTrigger className="h-12 font-bold">
                <SelectValue placeholder="Pilih Tim..." />
              </SelectTrigger>
              <SelectContent>
                {teams.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name} ({t.members.length} Orang)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button onClick={saveWeeklySchedule} className="w-full h-11 font-bold" disabled={!selectedTeamId || saving}>
              {saving ? "Menyimpan..." : "Simpan Jadwal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isTeamDialogOpen} onOpenChange={setIsTeamDialogOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>Bentuk Tim Baru</DialogTitle>
          </DialogHeader>
          <Input
            value={newTeamName}
            onChange={(e) => setNewTeamName(e.target.value)}
            placeholder="Misal: Tim Garuda"
            className="h-12"
          />
          <DialogFooter>
            <Button onClick={createTeam} className="w-full h-11 font-bold">
              Simpan Nama Tim
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}