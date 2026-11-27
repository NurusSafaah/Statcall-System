import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter 
} from "@/components/ui/dialog";
import { 
  Search, 
  ChevronLeft, 
  ChevronRight, 
  FileText,
  Loader2,
  Trash2,
  AlertTriangle,
  Users,
  Edit,
  UserCog,
  Filter,
  Download,
  RefreshCw 
} from "lucide-react";
import { toast } from "sonner";
import { usePermissions } from "@/hooks/use-permissions";

export const Route = createFileRoute("/admin/users")({
  head: () => ({ meta: [{ title: "Kelola Pengguna — Panel BPS" }] }),
  component: AdminUsersPage,
});

interface UserRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  created_at: string;
  user_roles?: { role: string }[] | { role: string } | null; 
}

interface MasterRole {
  role_name: string;
  display_name: string;
}

const ITEMS_PER_PAGE = 10;

function AdminUsersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { hasPermission, loading: permsLoading } = usePermissions();

  const [usersData, setUsersData] = useState<UserRow[]>([]);
  const [masterRoles, setMasterRoles] = useState<MasterRole[]>([]); 
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<string>("desc");
  
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [userToEdit, setUserToEdit] = useState<UserRow | null>(null);
  const [selectedRole, setSelectedRole] = useState<string>("user");
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    if (!permsLoading && !hasPermission("view_users")) {
      toast.error("Akses Ditolak! Anda tidak memiliki izin melihat data pengguna.");
      navigate({ to: "/admin" });
    }
  }, [permsLoading, navigate, hasPermission]);

  const fetchMasterRoles = async () => {
    try {
      // Mengambil referensi roles, Anda bisa membuat endpoint ini di backend Laravel
      const res = await fetch("http://localhost:8000/api/roles", { headers: { 'Accept': 'application/json' }});
      if (res.ok) {
        setMasterRoles(await res.json());
      }
    } catch (err) {
      console.error("Gagal mengambil data master roles", err);
    }
  };

  const fetchUsers = async () => {
    if (!hasPermission("view_users")) {
      setLoading(false);
      return;
    }
    
    setLoading(true);
    try {
      const url = new URL("http://localhost:8000/api/admin/users");
      url.searchParams.append("page", currentPage.toString());
      url.searchParams.append("limit", ITEMS_PER_PAGE.toString());
      url.searchParams.append("sort_order", sortOrder);
      if (roleFilter !== "all") url.searchParams.append("role", roleFilter);
      if (searchQuery.trim() !== "") url.searchParams.append("search", searchQuery.trim());

      const response = await fetch(url.toString(), { headers: { 'Accept': 'application/json' } });
      if (!response.ok) throw new Error("Gagal mengambil data dari server");

      const result = await response.json();
      setUsersData(result.data || []);
      setTotalCount(result.total || 0);
    } catch (error: any) {
      toast.error("Gagal memuat data: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!permsLoading) {
      if (hasPermission("view_users")) {
        fetchMasterRoles(); 
        fetchUsers();
      } else {
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, permsLoading, roleFilter, sortOrder]); 

  const downloadCSV = async () => {
    setIsDownloading(true);
    try {
      const url = new URL("http://localhost:8000/api/admin/users");
      url.searchParams.append("limit", "1000"); // Ambil semua untuk CSV
      url.searchParams.append("sort_order", sortOrder);
      if (roleFilter !== "all") url.searchParams.append("role", roleFilter);
      if (searchQuery.trim() !== "") url.searchParams.append("search", searchQuery.trim());

      const response = await fetch(url.toString(), { headers: { 'Accept': 'application/json' } });
      if (!response.ok) throw new Error("Gagal mengunduh dari server");
      
      const result = await response.json();
      const data = result.data || [];

      const headers = ["No", "Nama Pengguna", "Email", "WhatsApp", "Tanggal Mendaftar", "Role"];
      const csvRows = data.map((u: any, index: number) => {
        const uRole = Array.isArray(u.user_roles) ? u.user_roles[0]?.role : (u.user_roles as any)?.role || "user";
        const roleDisplay = masterRoles.find(r => r.role_name === uRole)?.display_name || uRole;
        
        return [
          index + 1,
          `"${u.name}"`,
          `"${u.email}"`,
          `"${u.phone || "-"}"`,
          `"${new Date(u.created_at).toLocaleDateString("id-ID")}"`,
          `"${roleDisplay}"`
        ].join(",");
      });

      const csvString = [headers.join(","), ...csvRows].join("\n");
      const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
      const dlUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", dlUrl);
      link.setAttribute("download", `Daftar_Pengguna_BPS_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      toast.success("Data berhasil diunduh!");
    } catch (err: any) {
      toast.error("Gagal mengunduh data: " + err.message);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchUsers();
  };

  const handleRefresh = () => {
    setCurrentPage(1);
    fetchMasterRoles(); 
    fetchUsers();
  };

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE) || 1;

  const handleEditClick = (u: UserRow) => {
    if (!hasPermission("edit_users")) {
      toast.error("Akses Ditolak", { description: "Anda tidak memiliki izin untuk mengubah jabatan pengguna." });
      return;
    }
    const currentRole = Array.isArray(u.user_roles) ? u.user_roles[0]?.role : (u.user_roles as { role: string })?.role || "user";
    setUserToEdit(u);
    setSelectedRole(currentRole);
    setIsEditDialogOpen(true);
  };

  const confirmEditRole = async () => {
    if (!hasPermission("edit_users")) {
      toast.error("Akses Ditolak", { description: "Anda tidak memiliki izin untuk mengubah jabatan pengguna." });
      return;
    }
    if (!userToEdit) return;
    setIsUpdatingRole(true);
    try {
      const response = await fetch(`http://localhost:8000/api/admin/users/${userToEdit.id}/role`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ role: selectedRole })
      });
      
      if (!response.ok) throw new Error("Gagal menyimpan jabatan pengguna");
      
      toast.success(`Jabatan ${userToEdit.name} berhasil diperbarui!`);
      setIsEditDialogOpen(false);
      fetchUsers();
    } catch (err: any) {
      toast.error("Gagal mengubah jabatan: " + err.message);
    } finally { setIsUpdatingRole(false); setUserToEdit(null); }
  };

  const handleDeleteClick = (id: string, name: string) => {
    if (!hasPermission("delete_users")) {
      toast.error("Akses Ditolak", { description: "Anda tidak memiliki izin untuk menghapus pengguna." });
      return;
    }
    setItemToDelete({ id, name });
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!hasPermission("delete_users")) {
      toast.error("Akses Ditolak", { description: "Anda tidak memiliki izin untuk menghapus pengguna." });
      return;
    }
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      const response = await fetch(`http://localhost:8000/api/admin/users/${itemToDelete.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Gagal menghapus pengguna");
      
      toast.success("Pengguna berhasil dihapus.");
      setIsDeleteDialogOpen(false);
      if (usersData.length === 1 && currentPage > 1) setCurrentPage(currentPage - 1); else fetchUsers();
    } catch (err: any) { 
      toast.error("Gagal menghapus pengguna: " + err.message); 
    } finally { 
      setIsDeleting(false); setItemToDelete(null); 
    }
  };

  const renderRoleBadge = (roleName: string) => {
    switch (roleName) {
      case "super_admin": return <Badge className="bg-purple-100 text-purple-700 border-purple-200">Super Admin</Badge>;
      case "admin_statcall": return <Badge className="bg-blue-100 text-blue-700 border-blue-200">Admin StatCall</Badge>;
      case "admin_sdi": return <Badge className="bg-teal-100 text-teal-700 border-teal-200">Admin SDI</Badge>;
      case "admin_desa_cantik": return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Admin Desa Cantik</Badge>;
      case "operator": return <Badge className="bg-amber-100 text-amber-700 border-amber-200">Operator</Badge>;
      case "user": return <Badge className="bg-slate-100 text-slate-700 border-slate-200">User / Masyarakat</Badge>;
    }
    
    const dynamicRole = masterRoles.find(r => r.role_name === roleName);
    return <Badge className="bg-slate-200 text-slate-800 border-slate-300">{dynamicRole?.display_name || roleName}</Badge>;
  };

  if (permsLoading) return <div className="py-12 text-center text-sm text-muted-foreground flex items-center justify-center gap-2"><Loader2 className="animate-spin h-4 w-4" /> Memverifikasi otorisasi...</div>;
  if (!hasPermission("view_users")) return null;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between border-b pb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-900">
            <Users className="text-primary h-6 w-6" /> Kelola Pengguna
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Kelola data masyarakat, instansi, atau petugas yang telah mendaftar di sistem BPS.
          </p>
        </div>
        
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={loading} className="h-9 border-slate-300 text-slate-700 hover:bg-slate-50 shadow-sm">
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button size="sm" onClick={downloadCSV} disabled={isDownloading || usersData.length === 0} className="h-9 bg-blue-900 hover:bg-blue-950 text-white shadow-sm border-0">
            {isDownloading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />} Unduh CSV
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 bg-slate-50/50 p-3 rounded-lg border border-slate-200 items-start md:items-center justify-between">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto flex-1">
          <Filter className="h-4 w-4 text-slate-400 hidden sm:block ml-1 shrink-0" />
          
          <Select value={roleFilter} onValueChange={(val) => { setRoleFilter(val); setCurrentPage(1); }}>
            <SelectTrigger className="w-full sm:w-[220px] bg-white h-9 border-slate-300">
              <SelectValue placeholder="Semua Jabatan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Jabatan</SelectItem>
              {masterRoles.map((role) => (
                <SelectItem key={`filter-${role.role_name}`} value={role.role_name}>
                  {role.display_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sortOrder} onValueChange={(val) => { setSortOrder(val); setCurrentPage(1); }}>
            <SelectTrigger className="w-full sm:w-[170px] bg-white h-9 border-slate-300">
              <SelectValue placeholder="Urutkan Waktu" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="desc">Terbaru Mendaftar</SelectItem>
              <SelectItem value="asc">Terlama Mendaftar</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <form onSubmit={handleSearch} className="relative w-full sm:w-80 shrink-0">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input placeholder="Cari nama, email, no WA..." className="pl-9 bg-white h-9 border-slate-300 w-full" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </form>
      </div>

      <Card className="border-border bg-white shadow-sm overflow-hidden flex flex-col min-h-[500px]">
        <div className="flex-1 overflow-x-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-400 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium">Memuat data pengguna...</p>
            </div>
          ) : usersData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-400 gap-2">
              <FileText className="h-10 w-10 text-slate-300 mb-2" />
              <p className="text-sm font-medium">Tidak ada pengguna yang ditemukan.</p>
            </div>
          ) : (
            <table className="w-full border-collapse text-sm text-left">
              <thead className="bg-slate-50/80">
                <tr>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap text-center">No</th>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600">Nama Pengguna</th>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600">Email</th>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap">WhatsApp</th>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap">Tanggal Mendaftar</th>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap text-center">Role / Jabatan</th>
                  
                  {(hasPermission("edit_users") || hasPermission("delete_users")) && (
                    <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap text-center">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {usersData.map((u, index) => {
                  const number = (currentPage - 1) * ITEMS_PER_PAGE + index + 1;
                  const currentRole = Array.isArray(u.user_roles) ? u.user_roles[0]?.role : (u.user_roles as any)?.role || "user";
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="border border-slate-200 px-4 py-3 text-center font-medium text-slate-500 w-[1%] whitespace-nowrap">{number}</td>
                      <td className="border border-slate-200 px-4 py-3 font-semibold text-slate-800">{u.name}</td>
                      <td className="border border-slate-200 px-4 py-3 text-slate-600">{u.email}</td>
                      <td className="border border-slate-200 px-4 py-3 text-slate-600 w-[1%] whitespace-nowrap">{u.phone || "-"}</td>
                      <td className="border border-slate-200 px-4 py-3 text-slate-600 w-[1%] whitespace-nowrap">{new Date(u.created_at).toLocaleDateString("id-ID", { dateStyle: "long" })}</td>
                      <td className="border border-slate-200 px-4 py-3 text-center w-[1%] whitespace-nowrap">{renderRoleBadge(currentRole)}</td>
                      
                      {(hasPermission("edit_users") || hasPermission("delete_users")) && (
                        <td className="border border-slate-200 px-4 py-3 w-[1%] whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            {hasPermission("edit_users") && (
                              <Button size="icon" variant="outline" className="h-8 w-8 text-amber-600 border-amber-100 hover:bg-amber-50" title="Edit Role" onClick={() => handleEditClick(u)}><Edit size={14} /></Button>
                            )}
                            {hasPermission("delete_users") && (
                              <Button size="icon" variant="outline" className="h-8 w-8 text-red-600 border-red-100 hover:bg-red-50" title="Hapus" onClick={() => handleDeleteClick(u.id, u.name)}><Trash2 size={14} /></Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <div className="border-t border-slate-200 p-4 bg-slate-50/50 flex flex-col sm:flex-row items-center gap-4 sm:gap-0 justify-between">
          <div className="text-xs font-medium text-slate-500">Menampilkan <span className="text-slate-900 font-bold">{usersData.length > 0 ? (currentPage - 1) * ITEMS_PER_PAGE + 1 : 0}</span> - <span className="text-slate-900 font-bold">{Math.min(currentPage * ITEMS_PER_PAGE, totalCount)}</span> dari <span className="text-slate-900 font-bold">{totalCount}</span> pengguna</div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1 || loading} className="h-8 px-3 border-slate-300"><ChevronLeft className="h-4 w-4 mr-1" /> Prev</Button>
            <div className="text-xs font-bold text-slate-600 px-3 py-1.5 bg-white border border-slate-200 rounded-md shadow-sm">Hal {currentPage} / {totalPages}</div>
            <Button variant="outline" size="sm" onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage >= totalPages || loading} className="h-8 px-3 border-slate-300">Next <ChevronRight className="h-4 w-4 ml-1" /></Button>
          </div>
        </div>
      </Card>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><UserCog className="h-5 w-5 text-primary" />Ubah Jabatan (Role)</DialogTitle>
            <DialogDescription>Ubah hak akses untuk pengguna <strong>{userToEdit?.name}</strong>.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-600 uppercase">Pilih Jabatan Baru</Label>
              <Select value={selectedRole} onValueChange={setSelectedRole}>
                <SelectTrigger className="w-full bg-white border-slate-300"><SelectValue placeholder="Pilih Role" /></SelectTrigger>
                <SelectContent>
                  {masterRoles.map((role) => (
                    <SelectItem key={`modal-${role.role_name}`} value={role.role_name}>
                      {role.display_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)} disabled={isUpdatingRole}>Batal</Button>
            <Button onClick={confirmEditRole} disabled={isUpdatingRole}>{isUpdatingRole ? "Menyimpan..." : "Simpan Perubahan"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2"><AlertTriangle className="h-5 w-5" /> Hapus Pengguna</DialogTitle>
            <DialogDescription className="pt-2">Apakah Anda yakin ingin menghapus akun <strong>{itemToDelete?.name}</strong>?<br/><br/>Semua data yang berkaitan mungkin akan ikut terhapus secara permanen.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} disabled={isDeleting}>Batal</Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={isDeleting}>{isDeleting ? "Menghapus..." : "Ya, Hapus Pengguna"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}