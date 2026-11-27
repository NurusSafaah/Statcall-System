import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useRole } from "@/hooks/use-role";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  CalendarDays, Clock, CheckCircle2, Activity, ArrowRight, XCircle, Trophy, Building, Users, Filter, Printer, Smile, PieChart as PieChartIcon, BarChart2
} from "lucide-react";
import { 
  BarChart, Bar, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell, Legend, PieChart, Pie 
} from "recharts";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Ringkasan — Panel BPS" }] }),
  component: AdminIndex,
});

interface DashboardStatRaw {
  id: number;
  status: string;
  department: string | null;
  created_at: string;
  operator_id: string | null;
  service_id: number | null;
  service_name: string | null;
  service_slug: string | null;
  operator_name: string | null;
  team_name: string | null;
  rating: number | null;
}

interface Stats {
  total: number; pending: number; process: number; on_going: number; completed: number; cancelled: number;
}

const PALETTE = {
  darkNavy: '#111844',
  indigo: '#4b5694',
  steelBlue: '#7288ae',
  beige: '#eae0cf',
  orange: '#f97316'
};

const STACKED_COLORS = [
  '#111844', '#2a3668', '#4b5694', '#5e70a0', '#7288ae', '#98adc8', '#c0d2e3', '#eae0cf'
];

function AdminIndex() {
  const { user } = useAuth();
  const { role, isOperator, isSuperAdmin, loading: roleLoading } = useRole(); 
  
  const [rawData, setRawData] = useState<DashboardStatRaw[]>([]);
  const [loading, setLoading] = useState(true);
  const [dynamicTitle, setDynamicTitle] = useState("Ringkasan Sistem");
  const [selectedYear, setSelectedYear] = useState<string>("all");

  useEffect(() => {
    const loadData = async () => {
      if (roleLoading || !user) return;
      setLoading(true);
      
      try {
        // 🛠️ MENGGUNAKAN FETCH KE LARAVEL
        const url = new URL("http://localhost:8000/api/admin/dashboard-stats");
        
        // Kirim parameter filter ke Laravel berdasarkan Hak Akses
        if (isOperator) {
          url.searchParams.append("operator_id", user.id);
        } else if (!isSuperAdmin && role?.startsWith("admin_")) {
          url.searchParams.append("service_slug", role.replace("admin_", ""));
        }

        const response = await fetch(url.toString(), {
          headers: { 'Accept': 'application/json' }
        });

        if (!response.ok) throw new Error("Gagal mengambil data statistik");

        const data = await response.json();
        const rows = (data as unknown as DashboardStatRaw[]) ?? [];
        setRawData(rows);

        // 🛠️ SET JUDUL DINAMIS
        if (isOperator) {
          setDynamicTitle("Ringkasan Tugas Saya");
        } else if (!isSuperAdmin && role?.startsWith("admin_")) {
          if (rows.length > 0 && rows[0].service_name) {
            setDynamicTitle(`Ringkasan ${rows[0].service_name}`);
          } else {
            const fallbackName = role.replace("admin_", "").split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
            setDynamicTitle(`Ringkasan ${fallbackName}`);
          }
        } else {
          setDynamicTitle("Ringkasan Sistem");
        }
      } catch (err) {
        console.error("Gagal memuat dashboard:", err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [role, user, roleLoading, isOperator, isSuperAdmin]);

  const { stats, monthlyData, deptData, topServices, operatorPerf, recentData, monthlyServiceData, uniqueServices, availableYears, satisfaction, busyDaysData } = useMemo(() => {
    const yearsSet = new Set<string>();
    rawData.forEach(r => yearsSet.add(new Date(r.created_at).getFullYear().toString()));
    const yearsList = Array.from(yearsSet).sort((a, b) => b.localeCompare(a)); 

    const filteredData = selectedYear === "all" 
      ? rawData 
      : rawData.filter(r => new Date(r.created_at).getFullYear().toString() === selectedYear);

    const s: Stats = { total: filteredData.length, pending: 0, process: 0, on_going: 0, completed: 0, cancelled: 0 };
    const months: Record<string, number> = {};
    const services: Record<string, number> = {};
    const depts: Record<string, number> = {};
    const ops: Record<string, { total: number; name: string; team: string }> = {};
    const monthlyMap: Record<string, Record<string, number>> = {};
    const uniqueServicesSet = new Set<string>();
    const busyDaysCount = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    
    let puas = 0;
    let kurang = 0;

    filteredData.forEach(r => {
      const statKey = r.status as keyof Omit<Stats, 'total'>;
      if (s[statKey] !== undefined) s[statKey]++;

      const d = new Date(r.created_at);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months[monthKey] = (months[monthKey] || 0) + 1;

      const dayIndex = d.getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
      busyDaysCount[dayIndex]++;

      const sName = r.service_name || 'Lainnya';
      services[sName] = (services[sName] || 0) + 1;
      uniqueServicesSet.add(sName);

      if (!monthlyMap[monthKey]) monthlyMap[monthKey] = {};
      monthlyMap[monthKey][sName] = (monthlyMap[monthKey][sName] || 0) + 1;

      const dName = r.department || 'Instansi Umum';
      depts[dName] = (depts[dName] || 0) + 1;

      if (r.status === "completed" && r.operator_id) {
        const opId = r.operator_id;
        if (!ops[opId]) ops[opId] = { total: 0, name: r.operator_name || "Anonim", team: r.team_name || "Tanpa Tim" };
        ops[opId].total += 1;
      }

      if (r.rating !== null) {
        if (r.rating >= 4) puas++;
        else kurang++;
      }
    });

    const totalFb = puas + kurang;
    const puasPct = totalFb > 0 ? Math.round((puas / totalFb) * 100) : 0;
    const kurangPct = totalFb > 0 ? 100 - puasPct : 0;

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Ags", "Sep", "Okt", "Nov", "Des"];
    
    const formattedMonthly: any[] = [];
    const formattedMonthlyService: any[] = [];

    if (selectedYear !== "all") {
      for (let i = 1; i <= 12; i++) {
        const mStr = String(i).padStart(2, '0');
        const key = `${selectedYear}-${mStr}`;
        const label = monthNames[i - 1];

        formattedMonthly.push({
          name: label,
          total: months[key] || 0
        });

        const sData: any = { name: label };
        uniqueServicesSet.forEach(svc => {
          sData[svc] = (monthlyMap[key] && monthlyMap[key][svc]) ? monthlyMap[key][svc] : 0;
        });
        formattedMonthlyService.push(sData);
      }
    } else {
      if (filteredData.length > 0) {
        const dates = filteredData.map(d => new Date(d.created_at).getTime());
        const minDate = new Date(Math.min(...dates));
        const maxDate = new Date(Math.max(...dates));

        let curYear = minDate.getFullYear();
        let curMonth = minDate.getMonth() + 1;
        const endYear = maxDate.getFullYear();
        const endMonth = maxDate.getMonth() + 1;

        while (curYear < endYear || (curYear === endYear && curMonth <= endMonth)) {
          const mStr = String(curMonth).padStart(2, '0');
          const key = `${curYear}-${mStr}`;
          const label = `${monthNames[curMonth - 1]} ${curYear}`;

          formattedMonthly.push({
            name: label,
            total: months[key] || 0
          });

          const sData: any = { name: label };
          uniqueServicesSet.forEach(svc => {
            sData[svc] = (monthlyMap[key] && monthlyMap[key][svc]) ? monthlyMap[key][svc] : 0;
          });
          formattedMonthlyService.push(sData);

          curMonth++;
          if (curMonth > 12) {
            curMonth = 1;
            curYear++;
          }
        }
      }
    }

    const dayLabels = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
    const formattedBusyDays = [1, 2, 3, 4, 5, 6, 0].map(dayIdx => ({
      name: dayLabels[dayIdx],
      total: busyDaysCount[dayIdx as keyof typeof busyDaysCount]
    }));

    return {
      stats: s,
      monthlyData: formattedMonthly,
      deptData: Object.entries(depts).map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total).slice(0, 5),
      topServices: Object.entries(services).map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total).slice(0, 3), 
      operatorPerf: Object.values(ops).sort((a, b) => b.total - a.total),
      recentData: filteredData.slice(0, 5), 
      monthlyServiceData: formattedMonthlyService,
      uniqueServices: Array.from(uniqueServicesSet),
      availableYears: yearsList,
      satisfaction: { puas: puasPct, kurang: kurangPct, total: totalFb },
      busyDaysData: formattedBusyDays
    };
  }, [rawData, selectedYear]);

  const statusData = useMemo(() => [
    { name: 'Selesai', value: stats.completed, color: '#059669' }, 
    { name: 'Menunggu', value: stats.pending, color: '#4b5694' }, 
    { name: 'Proses', value: stats.process + stats.on_going, color: '#7288ae' }, 
    { name: 'Batal', value: stats.cancelled, color: '#e11d48' } 
  ].filter(d => d.value > 0), [stats]);

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'completed': return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Selesai</Badge>;
      case 'cancelled': return <Badge className="bg-rose-100 text-rose-700 border-rose-200">Batal</Badge>;
      case 'pending': return <Badge className="bg-[#eae0cf] text-[#4b5694] border-[#7288ae]/30">Menunggu</Badge>;
      default: return <Badge className="bg-[#7288ae]/20 text-[#111844] border-[#7288ae]/40">Proses</Badge>;
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const cardTingkatKepuasan = (
    <Card className="p-6 border-[#eae0cf] lg:col-span-1 print:col-span-1 shadow-sm flex flex-col print:shadow-none print:border-slate-300 print:break-inside-avoid">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-[#111844] flex items-center gap-2">
          <Smile className="h-4 w-4 text-[#4b5694]" /> Tingkat Kepuasan
        </h3>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center relative min-h-[200px]">
        {satisfaction.total > 0 ? (
          <>
            <div className="relative w-full h-[160px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={[ { name: "Puas", value: satisfaction.puas, fill: PALETTE.indigo }, { name: "Kurang", value: satisfaction.kurang, fill: PALETTE.orange } ]} innerRadius={50} outerRadius={75} paddingAngle={3} dataKey="value" stroke="none" startAngle={90} endAngle={-270}>
                    <Cell fill={PALETTE.indigo} />
                    <Cell fill={PALETTE.orange} />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none print:scale-[0.8]">
                <div className="relative w-[100px] h-[100px]">
                  <svg className="absolute inset-0 w-full h-full text-[#eae0cf]" viewBox="0 0 100 100">
                    <line x1="20" y1="20" x2="80" y2="80" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                  <div className="absolute top-[14px] right-[10px] text-right">
                    <div className="text-[18px] font-black text-[#4b5694] leading-none">{satisfaction.puas}%</div>
                    <div className="text-[9px] font-bold text-[#7288ae] mt-0.5">Puas</div>
                  </div>
                  <div className="absolute bottom-[14px] left-[10px] text-left">
                    <div className="text-[18px] font-black text-[#f97316] leading-none">{satisfaction.kurang}%</div>
                    <div className="text-[9px] font-bold text-[#7288ae] mt-0.5">Kurang</div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="mt-2 flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 w-full pt-3 border-t border-[#eae0cf]/50">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-[#4b5694]" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}></div>
                <div className="text-[10px] font-medium text-[#7288ae]">
                  <strong className="text-[#111844]">Puas</strong> (Bintang 4-5)
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-[#f97316]" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}></div>
                <div className="text-[10px] font-medium text-[#7288ae]">
                  <strong className="text-[#111844]">Kurang</strong> (Bintang 1-3)
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="text-[#7288ae] text-sm">Belum ada feedback.</div>
        )}
      </div>
    </Card>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10 bg-slate-50/30 min-h-screen">
      
      <style>
        {`
          @media print {
            @page { size: landscape; margin: 10mm; }
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          }
        `}
      </style>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111844]">{dynamicTitle}</h1>
          <p className="text-sm text-[#7288ae] mt-1 print:hidden">
            {isOperator ? "Pantau statistik dan performa penyelesaian tugas Anda." : "Pantau statistik dan performa operasional seluruh layanan BPS."}
          </p>
          <p className="hidden print:block text-sm font-bold text-[#4b5694] mt-1">
            Periode Laporan: {selectedYear === "all" ? "Semua Tahun" : `Tahun ${selectedYear}`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handlePrint} className="flex items-center gap-2 bg-[#111844] hover:bg-[#2a3668] text-white px-3 py-1.5 rounded-lg text-sm font-bold transition-colors shadow-sm print:hidden">
            <Printer className="h-4 w-4" />
            <span className="hidden sm:inline">Cetak PDF</span>
          </button>
          {!loading && !roleLoading && availableYears.length > 0 && (
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-[#eae0cf] shadow-sm print:hidden">
              <Filter className="h-4 w-4 text-[#7288ae]" />
              <span className="text-sm font-medium text-[#4b5694] hidden sm:inline">Periode:</span>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="w-[140px] h-8 border-0 bg-transparent shadow-none focus:ring-0 px-2 font-bold text-[#111844]">
                  <SelectValue placeholder="Pilih Tahun" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" className="font-medium text-[#111844]">Semua Tahun</SelectItem>
                  {availableYears.map(year => (
                    <SelectItem key={year} value={year} className="font-medium text-[#111844]">{year}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>

      {loading || roleLoading ? (
        <div className="flex items-center justify-center h-64 text-[#7288ae] font-medium">Meracik data dasbor...</div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 print:grid-cols-5 print:gap-4">
            {[
              { label: "Total", val: stats.total, icon: Activity, color: "text-[#111844]", bg: "bg-[#eae0cf]" },
              { label: "Menunggu", val: stats.pending, icon: Clock, color: "text-[#4b5694]", bg: "bg-[#eae0cf]/60" },
              { label: "Berlangsung", val: stats.process + stats.on_going, icon: CalendarDays, color: "text-[#7288ae]", bg: "bg-[#eae0cf]/40" },
              { label: "Selesai", val: stats.completed, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
              { label: "Batal", val: stats.cancelled, icon: XCircle, color: "text-rose-500", bg: "bg-rose-50" },
            ].map((c, i) => (
              <Card key={i} className="p-5 border-[#eae0cf] shadow-sm transition-all hover:shadow-md hover:border-[#7288ae]/30 print:shadow-none print:border-slate-300 print:break-inside-avoid">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#7288ae]">{c.label}</div>
                  <div className={`p-2 rounded-lg ${c.bg} print:bg-transparent`}><c.icon className={`h-4 w-4 ${c.color}`} /></div>
                </div>
                <div className="mt-3 text-3xl font-bold text-[#111844]">{c.val}</div>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 print:grid-cols-4 print:gap-6">
            <Card className="p-6 border-[#eae0cf] lg:col-span-1 print:col-span-1 shadow-sm flex flex-col print:shadow-none print:border-slate-300 print:break-inside-avoid">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-[#111844] flex items-center gap-2">
                  <PieChartIcon className="h-4 w-4 text-[#4b5694]" /> Status Reservasi
                </h3>
              </div>
              <div className="flex-1 flex flex-col items-center justify-center relative min-h-[200px]">
                {stats.total > 0 ? (
                  <>
                    <div className="relative w-full h-[150px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={statusData} innerRadius={45} outerRadius={75} paddingAngle={3} dataKey="value" stroke="none">
                            {statusData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #eae0cf', fontSize: '12px', fontWeight: 'bold' }} itemStyle={{ color: PALETTE.darkNavy }} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                        <span className="text-2xl font-black text-[#111844] leading-none print:text-xl">{stats.total}</span>
                        <span className="text-[10px] font-bold text-[#7288ae] mt-1">Total</span>
                      </div>
                    </div>
                    
                    <div className="mt-2 grid grid-cols-2 gap-y-2 gap-x-1 w-full pt-4 border-t border-[#eae0cf]/50">
                      {statusData.map(s => (
                        <div key={s.name} className="flex items-center gap-1.5">
                          <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color, printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}></div>
                          <div className="text-[10px] font-medium text-[#7288ae] truncate">
                            <strong className="text-[#111844]">{s.value}</strong> {s.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="text-[#7288ae] text-sm">Tidak ada data.</div>
                )}
              </div>
            </Card>

            <Card className="p-6 border-[#eae0cf] lg:col-span-2 print:col-span-2 shadow-sm flex flex-col print:shadow-none print:border-slate-300 print:break-inside-avoid">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-[#111844] flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#4b5694]" /> Tren Reservasi
                </h3>
              </div>
              <div className="h-[230px] w-full">
                {monthlyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthlyData} margin={{ top: 5, right: 0, bottom: 5, left: -20 }}>
                      <defs>
                        <linearGradient id="colorTren" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={PALETTE.indigo} stopOpacity={0.4}/><stop offset="95%" stopColor={PALETTE.indigo} stopOpacity={0.0}/></linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eae0cf" />
                      <XAxis dataKey="name" tick={{fontSize: 10, fill: '#7288ae'}} tickLine={false} axisLine={false} />
                      <YAxis tick={{fontSize: 10, fill: '#7288ae'}} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #eae0cf' }} itemStyle={{ color: PALETTE.darkNavy, fontWeight: 'bold' }} />
                      <Area type="monotone" dataKey="total" name="Total Reservasi" stroke={PALETTE.indigo} strokeWidth={3} fill="url(#colorTren)" dot={{ stroke: PALETTE.indigo, strokeWidth: 2, fill: 'white', r: 4 }} activeDot={{ r: 6, stroke: PALETTE.indigo, strokeWidth: 2, fill: 'white' }} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-[#7288ae] text-sm">Tidak ada data.</div>
                )}
              </div>
            </Card>

            {isSuperAdmin ? (
              <Card className="p-6 border-[#eae0cf] lg:col-span-1 print:col-span-1 shadow-sm flex flex-col print:shadow-none print:border-slate-300 print:break-inside-avoid">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-[#111844] flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-[#4b5694]" /> Top 3 Layanan
                  </h3>
                </div>
                <div className="flex-1 flex items-end justify-center gap-1.5 h-full min-h-[200px]">
                  {topServices.length > 0 ? (
                    <>
                      {topServices[1] && (
                        <div className="flex flex-col items-center w-1/3">
                          <span className="text-[10px] sm:text-xs font-bold text-[#4b5694] text-center mb-2 line-clamp-2 leading-tight">{topServices[1].name}</span>
                          <div className="w-full bg-[#eae0cf]/80 rounded-t-md flex flex-col justify-end items-center pb-3 h-20 border-t-4 border-[#4b5694] relative print:border-b-0 print:border-slate-400" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
                            <span className="text-lg font-black text-[#7288ae]">2</span>
                            <div className="absolute -top-3 bg-white border border-[#4b5694] text-[#4b5694] text-[9px] font-bold px-1.5 py-0.5 rounded-full">{topServices[1].total}</div>
                          </div>
                        </div>
                      )}
                      {topServices[0] && (
                        <div className="flex flex-col items-center w-1/3 z-10 -mx-1">
                          <span className="text-xs sm:text-sm font-bold text-[#111844] text-center mb-2 line-clamp-2 leading-tight">{topServices[0].name}</span>
                          <div className="w-full bg-[#eae0cf] rounded-t-md flex flex-col justify-end items-center pb-3 h-28 border-t-4 border-[#111844] shadow-lg relative print:shadow-none print:border-slate-800" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
                            <Trophy className="h-4 w-4 text-[#111844] mb-1 print:hidden" />
                            <span className="text-2xl font-black text-[#111844]">1</span>
                            <div className="absolute -top-3 bg-[#111844] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full shadow-sm print:border print:border-slate-800">{topServices[0].total}</div>
                          </div>
                        </div>
                      )}
                      {topServices[2] && (
                        <div className="flex flex-col items-center w-1/3">
                          <span className="text-[10px] sm:text-xs font-bold text-[#7288ae] text-center mb-2 line-clamp-2 leading-tight">{topServices[2].name}</span>
                          <div className="w-full bg-[#eae0cf]/40 rounded-t-md flex flex-col justify-end items-center pb-3 h-14 border-t-4 border-[#7288ae] relative print:border-slate-300" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
                            <span className="text-base font-black text-[#7288ae]/70">3</span>
                            <div className="absolute -top-3 bg-white border border-[#7288ae] text-[#7288ae] text-[9px] font-bold px-1.5 py-0.5 rounded-full">{topServices[2].total}</div>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="w-full text-center text-[#7288ae] text-sm pb-10">Tidak ada data.</div>
                  )}
                </div>
              </Card>
            ) : (
              cardTingkatKepuasan
            )}
          </div>

          {isSuperAdmin && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:grid-cols-3 print:gap-6">
              <Card className="p-6 border-[#eae0cf] lg:col-span-2 print:col-span-2 shadow-sm flex flex-col print:shadow-none print:border-slate-300 print:break-inside-avoid">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-[#111844] flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#7288ae]" /> Distribusi Layanan
                  </h3>
                </div>
                <div className="h-[220px] w-full mt-2">
                  {monthlyServiceData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={monthlyServiceData} margin={{ top: 0, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eae0cf" />
                        <XAxis dataKey="name" tick={{fontSize: 10, fill: '#7288ae'}} tickLine={false} axisLine={false} />
                        <YAxis tick={{fontSize: 10, fill: '#7288ae'}} tickLine={false} axisLine={false} />
                        <Tooltip cursor={{fill: '#eae0cf', opacity: 0.4}} contentStyle={{ borderRadius: '8px', border: '1px solid #eae0cf' }} />
                        <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px', color: '#4b5694', fontWeight: '600' }} iconType="circle" iconSize={8} />
                        {uniqueServices.map((service, i) => (
                          <Bar key={service} dataKey={service} name={service} fill={STACKED_COLORS[i % STACKED_COLORS.length]} stackId="a" barSize={24} />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-[#7288ae] text-sm">Tidak ada data.</div>
                  )}
                </div>
              </Card>

              {cardTingkatKepuasan}
            </div>
          )}

          <div className={`grid grid-cols-1 gap-6 print:gap-6 ${isOperator ? 'lg:grid-cols-2 print:grid-cols-2' : 'lg:grid-cols-3 print:grid-cols-3'}`}>
            
            <Card className="p-6 border-[#eae0cf] shadow-sm flex flex-col print:shadow-none print:border-slate-300 print:break-inside-avoid print:p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-[#111844] flex items-center gap-2">
                  <Building className="h-4 w-4 text-[#4b5694]" /> Top 5 Instansi
                </h3>
              </div>
              <div className="h-[200px] w-full">
                {deptData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={deptData} layout="vertical" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#eae0cf" />
                      <XAxis type="number" hide />
                      <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#7288ae'}} width={100} />
                      <Tooltip cursor={{fill: '#eae0cf', opacity: 0.5}} contentStyle={{ borderRadius: '8px', border: '1px solid #eae0cf' }} />
                      <Bar dataKey="total" radius={[0, 25, 25, 0]} barSize={20} fill={PALETTE.darkNavy} label={{ position: 'right', fill: '#111844', fontSize: 11, fontWeight: 'bold' }}>
                        {deptData.map((_, i) => <Cell key={`cell-${i}`} fill={STACKED_COLORS[i % STACKED_COLORS.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-[#7288ae] text-sm">Tidak ada data.</div>
                )}
              </div>
            </Card>

            <Card className="p-6 border-[#eae0cf] shadow-sm flex flex-col print:shadow-none print:border-slate-300 print:break-inside-avoid print:p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-[#111844] flex items-center gap-2">
                  <BarChart2 className="h-4 w-4 text-[#4b5694]" /> Analisis Hari Sibuk
                </h3>
              </div>
              <div className="h-[200px] w-full">
                {stats.total > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={busyDaysData} margin={{ top: 20, right: 10, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eae0cf" />
                      <XAxis dataKey="name" tick={{fontSize: 10, fill: '#7288ae'}} tickLine={false} axisLine={false} />
                      <YAxis tick={{fontSize: 10, fill: '#7288ae'}} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip 
                        cursor={{fill: '#eae0cf', opacity: 0.4}} 
                        contentStyle={{ borderRadius: '8px', border: '1px solid #eae0cf', fontSize: '12px' }} 
                        itemStyle={{ color: PALETTE.darkNavy, fontWeight: 'bold' }}
                      />
                      <Bar 
                        dataKey="total" 
                        name="Reservasi"
                        fill={PALETTE.indigo} 
                        radius={[4, 4, 0, 0]} 
                        barSize={28}
                        label={{ position: 'top', fill: '#4b5694', fontSize: 10, fontWeight: 'bold' }}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-[#7288ae] text-sm">Tidak ada data.</div>
                )}
              </div>
            </Card>

            {!isOperator && (
              <Card className="p-6 border-[#eae0cf] shadow-sm flex flex-col print:shadow-none print:border-slate-300 print:break-inside-avoid print:p-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-[#111844] flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#7288ae]" /> Ranking Penyelesaian
                  </h3>
                </div>
                <div className="flex-1">
                  {operatorPerf.length > 0 ? (
                    <ul className="space-y-2">
                      {operatorPerf.slice(0, 5).map((op, i) => (
                        <li key={i} className="flex items-center justify-between p-2 rounded-lg border border-[#eae0cf]/50 bg-white print:border-slate-300 gap-3">
                          <div className={`flex items-center justify-center h-8 w-8 shrink-0 rounded-full font-black text-xs shadow-sm print:border print:border-slate-400 ${
                            i === 0 ? 'bg-[#111844] text-white border-2 border-[#111844]' : 
                            i === 1 ? 'bg-[#4b5694] text-white border-2 border-[#4b5694]' : 
                            i === 2 ? 'bg-[#7288ae] text-white border-2 border-[#7288ae]' : 
                            'bg-[#eae0cf]/40 text-[#7288ae] border border-[#eae0cf]'
                          }`} style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}>
                            #{i + 1}
                          </div>
                          <div className="flex flex-col flex-1">
                            <span className="font-bold text-[#111844] text-xs">{op.name}</span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[9px] font-semibold text-[#7288ae] bg-[#eae0cf]/40 px-1.5 py-0.5 rounded print:bg-slate-100">{op.team}</span>
                              <span className="text-[#eae0cf] text-[8px]">●</span>
                              <span className="text-[10px] font-bold text-[#4b5694]">{op.total} Tugas</span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-center text-[#7288ae] text-sm">Belum ada data.</div>
                  )}
                </div>
              </Card>
            )}
          </div>

          <Card className="p-6 border-[#eae0cf] shadow-sm flex flex-col print:shadow-none print:border-slate-300 w-full print:break-inside-avoid print:p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-[#111844] flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#7288ae]" /> {isOperator ? "Tugas Terbaru" : "Aktivitas Terbaru"}
              </h3>
            </div>
            <div className="flex-1">
              {recentData.length > 0 ? (
                <ul className="space-y-2">
                  {recentData.map(r => (
                    <li key={r.id}>
                      <Link to="/admin/reservations/$id" params={{ id: String(r.id) }} className="flex items-center justify-between p-2 rounded-lg border border-[#eae0cf]/50 bg-white print:border-slate-300 gap-3 pointer-events-none sm:pointer-events-auto">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="h-1.5 w-1.5 rounded-full bg-[#4b5694] shrink-0 print:bg-slate-500" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }}></div>
                          <div className="font-bold text-xs text-[#111844] truncate max-w-[150px] shrink-0">{r.service_name || "Layanan"}</div>
                          <span className="text-[#eae0cf] hidden sm:inline print:text-slate-300">|</span>
                          <div className="text-[11px] text-[#7288ae] font-medium truncate flex-1">{r.department || "Instansi"}</div>
                          <span className="text-[#eae0cf] hidden md:inline print:text-slate-300">|</span>
                          <div className="text-[10px] text-[#7288ae] hidden md:block shrink-0">
                            {new Date(r.created_at).toLocaleDateString("id-ID", { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                        <div className="shrink-0 scale-90 origin-right">{getStatusBadge(r.status)}</div>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-center text-[#7288ae] text-sm">Belum ada aktivitas.</div>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}