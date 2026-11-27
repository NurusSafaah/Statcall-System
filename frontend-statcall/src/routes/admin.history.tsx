import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter 
} from "@/components/ui/dialog";
import { 
  History, 
  Search, 
  ChevronLeft, 
  ChevronRight, 
  Eye, 
  FileText,
  Loader2,
  Trash2,
  Filter,
  AlertTriangle,
  Download,
  RefreshCw
} from "lucide-react";
import { toast } from "sonner";
import { usePermissions } from "@/hooks/use-permissions";

export const Route = createFileRoute("/admin/history")({
  head: () => ({ meta: [{ title: "Riwayat Layanan — Panel BPS" }] }),
  component: AdminHistoryPage,
});

interface HistoryItem {
  id: number;
  created_at: string;
  status: string;
  department: string | null;
  user_id: string;
  operator_id: string | null;
  cancel_reason?: string | null;
  users: { name: string } | null;
  operator: { name: string } | null;
  services: { name: string; slug: string } | null;
}

const ITEMS_PER_PAGE = 10;

function AdminHistoryPage() {
  const { user } = useAuth();
  const { role, isOperator, isAnyAdmin, isSuperAdmin, loading: roleLoading } = useRole();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();

  const [historyData, setHistoryData] = useState<HistoryItem[]>([]);
  const [servicesList, setServicesList] = useState<{name: string, slug: string}[]>([]); 
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<string>("desc");
  
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    if (!roleLoading && !isAnyAdmin && !isOperator) {
      navigate({ to: "/dashboard" });
    }
  }, [role, roleLoading, isAnyAdmin, isOperator, navigate]);

  useEffect(() => {
    const fetchServicesList = async () => {
      if (isSuperAdmin) {
        try {
          const res = await fetch("http://localhost:8000/api/services", { headers: { 'Accept': 'application/json' }});
          if (res.ok) setServicesList(await res.json());
        } catch (e) { console.error("Gagal menarik filter layanan", e); }
      }
    };
    fetchServicesList();
  }, [isSuperAdmin]);

  const fetchHistory = async () => {
    if (!user) return;
    setLoading(true);

    try {
      const url = new URL("http://localhost:8000/api/admin/history");
      url.searchParams.append("page", currentPage.toString());
      url.searchParams.append("limit", ITEMS_PER_PAGE.toString());
      url.searchParams.append("sort_order", sortOrder);

      if (statusFilter !== "all") url.searchParams.append("status", statusFilter);
      if (searchQuery.trim() !== "") url.searchParams.append("search", searchQuery.trim());

      let targetServiceSlug = "";
      if (!isSuperAdmin && role?.startsWith("admin_")) targetServiceSlug = role.replace("admin_", "");
      else if (isSuperAdmin && serviceFilter !== "all") targetServiceSlug = serviceFilter;
      if (targetServiceSlug) url.searchParams.append("service_slug", targetServiceSlug);

      if (isOperator) url.searchParams.append("operator_id", user.id);

      const response = await fetch(url.toString(), { headers: { 'Accept': 'application/json' } });
      if (!response.ok) throw new Error("Gagal mengambil data dari server");

      const result = await response.json();
      setHistoryData(result.data || []);
      setTotalCount(result.total || 0);

    } catch (error: any) {
      console.error("Gagal mengambil riwayat:", error);
      toast.error("Gagal memuat data: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!roleLoading) fetchHistory();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, roleLoading, user, statusFilter, serviceFilter, sortOrder]);

  const downloadCSV = async () => {
    setIsDownloading(true);
    try {
      const url = new URL("http://localhost:8000/api/admin/history");
      url.searchParams.append("limit", "1000"); // Ambil banyak data untuk CSV
      url.searchParams.append("sort_order", sortOrder);
      if (statusFilter !== "all") url.searchParams.append("status", statusFilter);
      if (searchQuery.trim() !== "") url.searchParams.append("search", searchQuery.trim());
      
      let targetServiceSlug = "";
      if (!isSuperAdmin && role?.startsWith("admin_")) targetServiceSlug = role.replace("admin_", "");
      else if (isSuperAdmin && serviceFilter !== "all") targetServiceSlug = serviceFilter;
      if (targetServiceSlug) url.searchParams.append("service_slug", targetServiceSlug);
      if (isOperator) url.searchParams.append("operator_id", user.id);

      const response = await fetch(url.toString(), { headers: { 'Accept': 'application/json' } });
      if (!response.ok) throw new Error("Gagal mengunduh dari server");
      const result = await response.json();
      const data = result.data || [];

      const headers = ["No", "Tanggal Ajuan", "Layanan", "Nama Lengkap", "Instansi", "Operator", "Status", "Alasan Batal"];
      const csvRows = data.map((item: any, index: number) => {
        const statusMap: Record<string, string> = { completed: "Selesai", cancelled: "Batal" };
        const statusName = statusMap[item.status] || item.status;
        const cancelReasonText = item.cancel_reason ? item.cancel_reason.replace(/"/g, '""') : "";
        
        return [
          index + 1,
          `"${new Date(item.created_at).toLocaleDateString("id-ID")}"`,
          `"${item.services?.name || "-"}"`,
          `"${item.users?.name || "Anonim"}"`,
          `"${item.department || "-"}"`,
          `"${item.operator?.name || "-"}"`,
          `"${statusName}"`,
          `"${cancelReasonText}"`
        ].join(",");
      });

      const csvString = [headers.join(","), ...csvRows].join("\n");
      const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
      const dlUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", dlUrl);
      link.setAttribute("download", `Arsip_Layanan_BPS_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      toast.success("Data riwayat berhasil diunduh!");
    } catch (err: any) {
      toast.error("Gagal mengunduh data: " + err.message);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchHistory();
  };

  const handleRefresh = () => {
    setCurrentPage(1);
    fetchHistory();
  };

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE) || 1;

  const renderStatus = (item: HistoryItem) => {
    switch (item.status) {
      case "completed": return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Selesai</Badge>;
      case "cancelled": 
        return (
          <Badge className="bg-red-100 text-red-700 border-red-200 cursor-help" title={item.cancel_reason ? `Alasan: ${item.cancel_reason}` : "Dibatalkan"}>
            Batal
          </Badge>
        );
      default: return <Badge className="bg-slate-100 text-slate-700 border-slate-200">-</Badge>;
    }
  };

  const handleDeleteClick = (id: number) => {
    setItemToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!hasPermission("delete_history")) {
      toast.error("Akses Ditolak", { description: "Anda tidak memiliki izin untuk menghapus arsip riwayat." });
      return;
    }

    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      const response = await fetch(`http://localhost:8000/api/admin/history/${itemToDelete}`, {
        method: 'DELETE',
        headers: { 'Accept': 'application/json' }
      });
      if (!response.ok) throw new Error("Gagal menghapus data di server");
      
      toast.success("Data riwayat berhasil dihapus.");
      setIsDeleteDialogOpen(false);
      fetchHistory();
    } catch (err: any) {
      toast.error("Gagal menghapus data: " + err.message);
    } finally {
      setIsDeleting(false);
      setItemToDelete(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      <div className="flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between border-b pb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-900">
            <History className="text-primary h-6 w-6" /> Arsip Riwayat Layanan
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Pantau seluruh data reservasi yang telah selesai atau dibatalkan.
          </p>
        </div>
        
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={loading} className="h-9 border-slate-300 text-slate-700 hover:bg-slate-50 shadow-sm">
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button size="sm" onClick={downloadCSV} disabled={isDownloading || historyData.length === 0} className="h-9 bg-blue-900 hover:bg-blue-950 text-white shadow-sm border-0 disabled:bg-blue-950 disabled:text-white disabled:opacity-50">
            {isDownloading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />} Unduh CSV
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 bg-slate-50/50 p-3 rounded-lg border border-slate-200 items-start md:items-center justify-between">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto flex-1">
          <Filter className="h-4 w-4 text-slate-400 hidden sm:block ml-1 shrink-0" />
          
          <Select value={statusFilter} onValueChange={(val) => { setStatusFilter(val); setCurrentPage(1); }}>
            <SelectTrigger className="w-full sm:w-[150px] bg-white h-9 border-slate-300">
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="completed">Status: Selesai</SelectItem>
              <SelectItem value="cancelled">Status: Batal</SelectItem>
            </SelectContent>
          </Select>

          {isSuperAdmin && (
            <Select value={serviceFilter} onValueChange={(val) => { setServiceFilter(val); setCurrentPage(1); }}>
              <SelectTrigger className="w-full sm:w-[190px] bg-white h-9 border-slate-300">
                <SelectValue placeholder="Semua Layanan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Layanan</SelectItem>
                {servicesList.map(s => (
                  <SelectItem key={s.slug} value={s.slug}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={sortOrder} onValueChange={(val) => { setSortOrder(val); setCurrentPage(1); }}>
            <SelectTrigger className="w-full sm:w-[160px] bg-white h-9 border-slate-300">
              <SelectValue placeholder="Urutkan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="desc">Urutan: Terbaru</SelectItem>
              <SelectItem value="asc">Urutan: Terlama</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <form onSubmit={handleSearch} className="relative w-full sm:w-72 shrink-0">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input 
            placeholder="Cari instansi..." 
            className="pl-9 bg-white h-9 border-slate-300 w-full"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </form>
      </div>

      <Card className="border-border bg-white shadow-sm overflow-hidden flex flex-col min-h-[500px]">
        <div className="flex-1 overflow-x-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-400 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium">Memuat data riwayat...</p>
            </div>
          ) : historyData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-400 gap-2">
              <FileText className="h-10 w-10 text-slate-300 mb-2" />
              <p className="text-sm font-medium">Tidak ada data riwayat yang ditemukan.</p>
            </div>
          ) : (
            <table className="w-full border-collapse text-sm text-left">
              <thead className="bg-slate-50/80">
                <tr>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap text-center">No</th>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap">Tanggal Ajuan</th>
                  {isSuperAdmin && <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap">Layanan</th>}
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap">Nama Lengkap</th>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600">Instansi</th>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap text-center">Status</th>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {historyData.map((item, index) => {
                  const number = (currentPage - 1) * ITEMS_PER_PAGE + index + 1;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="border border-slate-200 px-4 py-3 text-center font-medium text-slate-500">{number}</td>
                      <td className="border border-slate-200 px-4 py-3 whitespace-nowrap">
                        {new Date(item.created_at).toLocaleDateString("id-ID", { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>
                      {isSuperAdmin && (
                        <td className="border border-slate-200 px-4 py-3 font-semibold text-primary whitespace-nowrap">
                          {item.services?.name || "-"}
                        </td>
                      )}
                      <td className="border border-slate-200 px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">{item.users?.name}</td>
                      <td className="border border-slate-200 px-4 py-3 text-slate-600">{item.department || "-"}</td>
                      <td className="border border-slate-200 px-4 py-3 text-center whitespace-nowrap">{renderStatus(item)}</td>
                      <td className="border border-slate-200 px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <Button asChild size="icon" variant="outline" className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 border-blue-100" title="Detail">
                            <Link to="/admin/reservations/$id" params={{ id: String(item.id) }}><Eye size={14} /></Link>
                          </Button>
                          
                          {hasPermission("delete_history") && (
                            <Button size="icon" variant="outline" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-100" title="Hapus" onClick={() => handleDeleteClick(item.id)}>
                              <Trash2 size={14} />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="border-t border-slate-200 p-4 bg-slate-50/50 flex flex-col sm:flex-row items-center gap-4 sm:gap-0 justify-between">
          <div className="text-xs font-medium text-slate-500">
            Menampilkan <span className="text-slate-900 font-bold">{historyData.length > 0 ? (currentPage - 1) * ITEMS_PER_PAGE + 1 : 0}</span> - <span className="text-slate-900 font-bold">{Math.min(currentPage * ITEMS_PER_PAGE, totalCount)}</span> dari <span className="text-slate-900 font-bold">{totalCount}</span> arsip
          </div>
          
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1 || loading} className="h-8 px-3 border-slate-300">
              <ChevronLeft className="h-4 w-4 mr-1" /> Prev
            </Button>
            <div className="text-xs font-bold text-slate-600 px-3 py-1.5 bg-white border border-slate-200 rounded-md shadow-sm">Hal {currentPage} / {totalPages}</div>
            <Button variant="outline" size="sm" onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage >= totalPages || loading} className="h-8 px-3 border-slate-300">
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      </Card>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2"><AlertTriangle className="h-5 w-5" /> Hapus Data Riwayat</DialogTitle>
            <DialogDescription className="pt-2">
              Apakah Anda yakin ingin menghapus data reservasi ID <strong>#{itemToDelete}</strong> secara permanen?<br/><br/>
              Tindakan ini tidak dapat dibatalkan dan semua data terkait mungkin akan hilang.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} disabled={isDeleting}>Batal</Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={isDeleting}>{isDeleting ? "Menghapus..." : "Ya, Hapus Data"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}