import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter 
} from "@/components/ui/dialog";
import { 
  Search, ChevronLeft, ChevronRight, FileText, Loader2, Filter, MessageSquareQuote, Star, Download, RefreshCw, Trash2, AlertTriangle
} from "lucide-react";
import { toast } from "sonner";
import { usePermissions } from "@/hooks/use-permissions";

export const Route = createFileRoute("/admin/testimoni")({
  head: () => ({ meta: [{ title: "Testimoni & Ulasan — Panel BPS" }] }),
  component: AdminTestimoniPage,
});

interface FeedbackItem {
  id: string;
  reservation_id: string;
  rating: number;
  testimony_user: string | null; 
  created_at: string;
  reservations: {
    department: string | null;
    user_id: string;
    operator_id: string | null;
    services: { name: string; slug: string } | null;
  } | null;
  users?: { name: string } | null;
  operator?: { name: string } | null;
}

const ITEMS_PER_PAGE = 10;

function AdminTestimoniPage() {
  const { user } = useAuth();
  const { role, isOperator, isAnyAdmin, isSuperAdmin, loading: roleLoading } = useRole();
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();

  const [feedbackData, setFeedbackData] = useState<FeedbackItem[]>([]);
  const [servicesList, setServicesList] = useState<{name: string, slug: string}[]>([]); 
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  
  const [ratingFilter, setRatingFilter] = useState<string>("all");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<string>("desc");
  
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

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
        } catch (e) { console.error("Gagal menarik data layanan", e); }
      }
    };
    fetchServicesList();
  }, [isSuperAdmin]);

  const fetchFeedback = async () => {
    if (!user) return;
    setLoading(true);

    try {
      const url = new URL("http://localhost:8000/api/admin/feedback");
      url.searchParams.append("page", currentPage.toString());
      url.searchParams.append("limit", ITEMS_PER_PAGE.toString());
      url.searchParams.append("sort_order", sortOrder);
      
      if (ratingFilter !== "all") url.searchParams.append("rating", ratingFilter);
      if (searchQuery.trim() !== "") url.searchParams.append("search", searchQuery.trim());

      let targetServiceSlug = "";
      if (!isSuperAdmin && role?.startsWith("admin_")) targetServiceSlug = role.replace("admin_", "");
      else if (isSuperAdmin && serviceFilter !== "all") targetServiceSlug = serviceFilter;
      if (targetServiceSlug) url.searchParams.append("service_slug", targetServiceSlug);

      if (isOperator) url.searchParams.append("operator_id", user.id);

      const response = await fetch(url.toString(), { headers: { 'Accept': 'application/json' } });
      if (!response.ok) throw new Error("Gagal menarik data testimoni dari server");

      const result = await response.json();
      setFeedbackData(result.data || []);
      setTotalCount(result.total || 0);

    } catch (error: any) {
      toast.error("Gagal memuat data: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!roleLoading) fetchFeedback();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, roleLoading, user, ratingFilter, serviceFilter, sortOrder]);

  const downloadCSV = async () => {
    setIsDownloading(true);
    try {
      const url = new URL("http://localhost:8000/api/admin/feedback");
      url.searchParams.append("limit", "1000"); // Ambil semua untuk CSV
      url.searchParams.append("sort_order", sortOrder);
      if (ratingFilter !== "all") url.searchParams.append("rating", ratingFilter);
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

      const headers = ["No", "Tanggal", "Layanan", "Nama Lengkap", "Instansi", "Operator", "Rating", "Ulasan"];
      const csvRows = data.map((item: any, index: number) => {
        return [
          index + 1,
          `"${new Date(item.created_at).toLocaleDateString("id-ID")}"`,
          `"${item.reservations?.services?.name || "-"}"`,
          `"${item.users?.name || "Anonim"}"`,
          `"${item.reservations?.department || "-"}"`,
          `"${item.operator?.name || "-"}"`,
          `"${item.rating}"`,
          `"${(item.testimony_user || "").replace(/"/g, '""')}"` 
        ].join(",");
      });

      const csvString = [headers.join(","), ...csvRows].join("\n");
      const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
      const dlUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", dlUrl);
      link.setAttribute("download", `Daftar_Testimoni_BPS_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("Data testimoni berhasil diunduh!");
    } catch (err: any) {
      toast.error("Gagal mengunduh data: " + err.message);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => { e.preventDefault(); setCurrentPage(1); fetchFeedback(); };
  const handleRefresh = () => { setCurrentPage(1); fetchFeedback(); };
  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE) || 1;

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-0.5 justify-center">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star key={star} className={`h-4 w-4 ${star <= rating ? "fill-warning text-warning" : "fill-muted text-muted/30"}`} />
        ))}
      </div>
    );
  };

  const handleDeleteClick = (id: string) => {
    setItemToDelete(id);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!hasPermission("delete_testimoni")) {
      toast.error("Akses Ditolak", { description: "Anda tidak memiliki izin untuk menghapus testimoni." });
      return;
    }

    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      const response = await fetch(`http://localhost:8000/api/admin/feedback/${itemToDelete}`, {
        method: "DELETE", headers: { 'Accept': 'application/json' }
      });
      if (!response.ok) throw new Error("Gagal menghapus testimoni dari server");
      
      toast.success("Testimoni berhasil dihapus permanen.");
      setIsDeleteDialogOpen(false);
      fetchFeedback();
    } catch (err: any) {
      toast.error("Gagal menghapus data: " + err.message);
    } finally {
      setIsDeleting(false);
      setItemToDelete(null);
    }
  };

  let pageTitle = "Testimoni & Ulasan";
  if (isOperator) pageTitle = "Testimoni Untuk Saya";
  else if (!isSuperAdmin && role?.startsWith("admin_")) {
    if (feedbackData.length > 0 && feedbackData[0].reservations?.services?.name) {
      pageTitle = `Ulasan ${feedbackData[0].reservations.services.name}`;
    } else {
      const fallback = role.replace("admin_", "").split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
      pageTitle = `Ulasan ${fallback}`;
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between border-b pb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2 text-slate-900">
            <MessageSquareQuote className="text-primary h-6 w-6" /> {pageTitle}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isOperator ? "Daftar apresiasi dan masukan dari masyarakat untuk Anda." : "Pantau tingkat kepuasan masyarakat terhadap layanan di divisi Anda."}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleRefresh} disabled={loading} className="h-9 border-slate-300 text-slate-700 hover:bg-slate-50 shadow-sm"><RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />Refresh</Button>
          <Button size="sm" onClick={downloadCSV} disabled={isDownloading || feedbackData.length === 0} className="h-9 bg-blue-900 hover:bg-blue-950 text-white shadow-sm border-0 disabled:opacity-50">{isDownloading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}Unduh CSV</Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 bg-slate-50/50 p-3 rounded-lg border border-slate-200 items-start md:items-center justify-between">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto flex-1">
          <Filter className="h-4 w-4 text-slate-400 hidden sm:block ml-1 shrink-0" />
          <Select value={ratingFilter} onValueChange={(val) => { setRatingFilter(val); setCurrentPage(1); }}>
            <SelectTrigger className="w-full sm:w-[150px] bg-white h-9 border-slate-300"><SelectValue placeholder="Semua Rating" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Rating</SelectItem>
              <SelectItem value="5">⭐⭐⭐⭐⭐ (5)</SelectItem>
              <SelectItem value="4">⭐⭐⭐⭐ (4)</SelectItem>
              <SelectItem value="3">⭐⭐⭐ (3)</SelectItem>
              <SelectItem value="2">⭐⭐ (2)</SelectItem>
              <SelectItem value="1">⭐ (1)</SelectItem>
            </SelectContent>
          </Select>

          {isSuperAdmin && (
            <Select value={serviceFilter} onValueChange={(val) => { setServiceFilter(val); setCurrentPage(1); }}>
              <SelectTrigger className="w-full sm:w-[190px] bg-white h-9 border-slate-300"><SelectValue placeholder="Semua Layanan" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Layanan</SelectItem>
                {servicesList.map(s => <SelectItem key={s.slug} value={s.slug}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}

          <Select value={sortOrder} onValueChange={(val) => { setSortOrder(val); setCurrentPage(1); }}>
            <SelectTrigger className="w-full sm:w-[150px] bg-white h-9 border-slate-300"><SelectValue placeholder="Urutkan" /></SelectTrigger>
            <SelectContent><SelectItem value="desc">Urutan: Terbaru</SelectItem><SelectItem value="asc">Urutan: Terlama</SelectItem></SelectContent>
          </Select>
        </div>

        <form onSubmit={handleSearch} className="relative w-full sm:w-72 shrink-0">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input placeholder="Cari kata di ulasan..." className="pl-9 bg-white h-9 border-slate-300 w-full" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </form>
      </div>

      <Card className="border-border bg-white shadow-sm overflow-hidden flex flex-col min-h-[500px]">
        <div className="flex-1 overflow-x-auto">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-400 gap-3"><Loader2 className="h-8 w-8 animate-spin text-primary" /><p className="text-sm font-medium">Memuat data testimoni...</p></div>
          ) : feedbackData.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-slate-400 gap-2"><MessageSquareQuote className="h-10 w-10 text-slate-300 mb-2" /><p className="text-sm font-medium">Belum ada testimoni untuk kriteria ini.</p></div>
          ) : (
            <table className="w-full border-collapse text-sm text-left">
              <thead className="bg-slate-50/80">
                <tr>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap text-center">No</th>
                  {isSuperAdmin && <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap">Layanan</th>}
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap">Nama Lengkap</th>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600">Instansi</th>
                  {!isOperator && <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap">Operator</th>}
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap text-center">Rating</th>
                  <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 min-w-[200px]">Ulasan</th>
                  {hasPermission("delete_testimoni") && (
                    <th className="border border-slate-200 px-4 py-3 font-bold text-slate-600 w-[1%] whitespace-nowrap text-center">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {feedbackData.map((item, index) => {
                  const number = (currentPage - 1) * ITEMS_PER_PAGE + index + 1;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="border border-slate-200 px-4 py-3 text-center font-medium text-slate-500 w-[1%] whitespace-nowrap">{number}</td>
                      {isSuperAdmin && <td className="border border-slate-200 px-4 py-3 font-semibold text-primary w-[1%] whitespace-nowrap">{item.reservations?.services?.name || "-"}</td>}
                      <td className="border border-slate-200 px-4 py-3 font-semibold text-slate-800 w-[1%] whitespace-nowrap">{item.users?.name || "-"}</td>
                      <td className="border border-slate-200 px-4 py-3 text-slate-600 w-[1%] whitespace-nowrap">{item.reservations?.department || "-"}</td>
                      {!isOperator && <td className="border border-slate-200 px-4 py-3 text-slate-600 w-[1%] whitespace-nowrap">{item.operator?.name || <span className="text-slate-400 text-xs italic">Tanpa Operator</span>}</td>}
                      <td className="border border-slate-200 px-4 py-3 text-center w-[1%] whitespace-nowrap">
                        {renderStars(item.rating)}
                        <div className="text-[10px] text-muted-foreground mt-1 font-medium">{new Date(item.created_at).toLocaleDateString("id-ID", { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                      </td>
                      <td className="border border-slate-200 px-4 py-3 text-slate-700 italic">{item.testimony_user ? `"${item.testimony_user}"` : <span className="text-slate-400">- Tidak meninggalkan ulasan tertulis -</span>}</td>
                      
                      {hasPermission("delete_testimoni") && (
                        <td className="border border-slate-200 px-4 py-3 w-[1%] whitespace-nowrap text-center">
                          <Button size="icon" variant="outline" className="h-8 w-8 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-100" title="Hapus Ulasan" onClick={() => handleDeleteClick(item.id)}>
                            <Trash2 size={14} />
                          </Button>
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
          <div className="text-xs font-medium text-slate-500">Menampilkan <span className="text-slate-900 font-bold">{feedbackData.length > 0 ? (currentPage - 1) * ITEMS_PER_PAGE + 1 : 0}</span> - <span className="text-slate-900 font-bold">{Math.min(currentPage * ITEMS_PER_PAGE, totalCount)}</span> dari <span className="text-slate-900 font-bold">{totalCount}</span> data</div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))} disabled={currentPage === 1 || loading} className="h-8 px-3 border-slate-300"><ChevronLeft className="h-4 w-4 mr-1" /> Prev</Button>
            <div className="text-xs font-bold text-slate-600 px-3 py-1.5 bg-white border border-slate-200 rounded-md shadow-sm">Hal {currentPage} / {totalPages}</div>
            <Button variant="outline" size="sm" onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} disabled={currentPage >= totalPages || loading} className="h-8 px-3 border-slate-300">Next <ChevronRight className="h-4 w-4 ml-1" /></Button>
          </div>
        </div>
      </Card>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2"><AlertTriangle className="h-5 w-5" /> Hapus Testimoni</DialogTitle>
            <DialogDescription className="pt-2">Apakah Anda yakin ingin menghapus ulasan ini secara permanen?<br/><br/>Tindakan ini tidak dapat dibatalkan.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)} disabled={isDeleting}>Batal</Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={isDeleting}>{isDeleting ? "Menghapus..." : "Ya, Hapus"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}