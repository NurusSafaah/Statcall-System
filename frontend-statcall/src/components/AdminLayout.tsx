import { Link, useLocation, useNavigate, Outlet } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";
import {
  LayoutDashboard, ListChecks, Headset, History, Users,
  Settings2, ShieldAlert, LogOut, Star, FileText, UserCircle,
  ChevronLeft, ChevronRight, ChevronDown, User, Settings, AlertCircle
} from "lucide-react";
import { useRole } from "@/hooks/use-role";
import { useAuth } from "@/hooks/use-auth";
import bpsLogo from "@/assets/bps-logo.png";

import { usePermissions } from "@/hooks/use-permissions";

interface AdminLayoutProps {
  isLocked?: boolean;
}

const ALL_NAV = [
  {
    group: "Utama",
    items: [
      { to: "/admin", label: "Ringkasan", icon: LayoutDashboard, exact: true, permissionKey: "view_dashboard" },
      { to: "/admin/reservations", label: "Reservasi", icon: ListChecks, exact: false, permissionKey: "view_reservations" },
    ]
  },
  {
    group: "Operasional",
    items: [
      { to: "/admin/history", label: "Riwayat", icon: History, exact: false, permissionKey: "view_history" },
      { to: "/admin/notulensi", label: "Notulensi", icon: FileText, exact: false, permissionKey: "view_notulensi" },
      { to: "/admin/testimoni", label: "Testimoni", icon: Star, exact: false, permissionKey: "view_testimoni" },
    ]
  },
  {
    group: "Manajemen",
    items: [
      { to: "/admin/operators", label: "Operator", icon: Headset, exact: false, permissionKey: "view_operator" },
      { to: "/admin/users", label: "Pengguna", icon: Users, exact: false, permissionKey: "view_users" },
      { to: "/admin/services", label: "Layanan", icon: Settings2, exact: false, permissionKey: "view_services" },
      { to: "/admin/roles", label: "Role & Akses", icon: ShieldAlert, exact: false, permissionKey: "view_roles" },
    ]
  }
];

export function AdminLayout({ isLocked }: AdminLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { role } = useRole();

  const { hasPermission } = usePermissions();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const [roleDisplayName, setRoleDisplayName] = useState("Administrator");

  useEffect(() => {
    const fetchRoleName = async () => {
      if (!role) return;

      const setFallbackRoleName = () => {
        if (role === "super_admin") setRoleDisplayName("Super Admin");
        else if (role === "operator") setRoleDisplayName("Operator BPS");
        else if (role.startsWith("admin_")) {
          const fallback = role
            .replace("admin_", "")
            .split("-")
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(" ");
          setRoleDisplayName(`Admin ${fallback}`);
        } else {
          setRoleDisplayName(role);
        }
      };

      try {
        const res = await fetch("http://localhost:8000/api/roles", {
          headers: { Accept: "application/json" },
        });
        if (res.ok) {
          const rolesList = await res.json();
          const matched = Array.isArray(rolesList)
            ? rolesList.find((r: any) => (r.role_name || r.name) === role)
            : null;
          const label = matched?.display_name || matched?.label;
          if (label) {
            setRoleDisplayName(label);
            return;
          }
        }
        setFallbackRoleName();
      } catch (err) {
        console.error("Gagal memuat label role", err);
        setFallbackRoleName();
      }
    };

    fetchRoleName();
  }, [role]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    setIsProfileOpen(false);
    navigate({ to: "/" });
  };

  const displayPetugasName =
    user?.name || user?.user_metadata?.full_name || user?.email || "Petugas BPS";

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white/80 backdrop-blur-md">
        <div className="px-6 md:px-10 lg:px-14 flex h-16 items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/admin" className="flex items-center gap-3 transition-all hover:opacity-80">
              <img src={bpsLogo} alt="BPS" className="h-10 w-10 object-contain" />
              <div className="flex flex-col">
                <span className="text-sm font-extrabold tracking-tight text-slate-900 leading-none">PANEL ADMIN BPS</span>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Kota Surabaya</span>
              </div>
            </Link>

            {isLocked && location.pathname !== "/admin/profile" && (
              <div className="ml-4 hidden lg:flex items-center gap-2 rounded-full bg-red-50 px-3 py-1 text-[10px] font-bold text-red-600 border border-red-100 animate-pulse uppercase tracking-wider">
                <AlertCircle size={12} /> Akses Terbatas - Lengkapi Profil
              </div>
            )}
          </div>

          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className="flex items-center gap-3 rounded-full p-1 transition-all hover:bg-slate-100"
            >
              <div className="hidden text-right md:block">
                <div className="text-sm font-semibold text-slate-900">{displayPetugasName}</div>
                <div className="text-[10px] font-bold text-primary uppercase tracking-wide">{roleDisplayName}</div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400 border border-slate-200 overflow-hidden">
                <UserCircle className="h-full w-full" />
              </div>
              <ChevronDown size={16} className={`text-slate-400 transition-transform duration-200 ${isProfileOpen ? "rotate-180" : ""}`} />
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-56 origin-top-right rounded-2xl border border-slate-200 bg-white p-2 shadow-xl animate-in fade-in zoom-in-95 duration-200">
                <div className="px-3 py-2 mb-2 border-b border-slate-100">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Akun Saya</p>
                </div>

                <Link
                  to="/admin/profile"
                  onClick={() => setIsProfileOpen(false)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-primary transition-colors"
                >
                  <User size={18} /> Profil Saya
                </Link>

                <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-primary transition-colors">
                  <Settings size={18} /> Pengaturan
                </button>
                <div className="my-1 border-t border-slate-100"></div>
                <button
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-destructive hover:bg-destructive/5 transition-colors"
                >
                  <LogOut size={18} /> Keluar
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 relative overflow-hidden">
        <aside
          className={`hidden md:flex flex-col border-r border-slate-200 bg-white transition-all duration-300 ease-in-out relative ${
            isCollapsed ? "w-20" : "w-64"
          }`}
        >
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="absolute -right-3 top-6 z-50 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm hover:text-primary transition-colors"
          >
            {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>

          <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-8">
            {ALL_NAV.map((group) => {
              const visibleItems = group.items.filter((item) => hasPermission(item.permissionKey));

              if (visibleItems.length === 0) return null;

              return (
                <div key={group.group} className="space-y-3">
                  <h4 className={`px-3 text-[11px] font-extrabold uppercase tracking-[0.2em] text-slate-400 transition-opacity duration-300 ${
                    isCollapsed ? "opacity-0 invisible h-0" : "opacity-100"
                  }`}>
                    {group.group}
                  </h4>

                  <nav className="space-y-1.5">
                    {visibleItems.map((item) => {
                      const active = item.exact
                        ? location.pathname === item.to
                        : location.pathname.startsWith(item.to);
                      const Icon = item.icon;

                      const isDisabled = isLocked && item.to !== "/admin/profile";

                      if (isDisabled) {
                        return (
                          <div
                            key={item.to}
                            className={`flex items-center rounded-xl opacity-40 cursor-not-allowed ${
                              isCollapsed ? "justify-center px-0 py-3" : "px-4 py-2.5"
                            } text-slate-300`}
                          >
                            <Icon className={`shrink-0 ${isCollapsed ? "h-6 w-6" : "h-4 w-4 mr-3"}`} />
                            {!isCollapsed && <span className="text-sm font-semibold">{item.label}</span>}
                          </div>
                        );
                      }

                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          title={isCollapsed ? item.label : ""}
                          className={`group flex items-center rounded-xl transition-all duration-200 ${
                            isCollapsed ? "justify-center px-0 py-3" : "px-4 py-2.5"
                          } ${
                            active
                              ? "bg-primary text-white shadow-lg shadow-primary/25"
                              : "text-slate-500 hover:bg-slate-50 hover:text-primary"
                          }`}
                        >
                          <Icon className={`shrink-0 ${active ? "text-white" : "text-slate-400 group-hover:text-primary"} ${
                            isCollapsed ? "h-6 w-6" : "h-4 w-4 mr-3"
                          }`} />

                          <span className={`text-sm font-semibold whitespace-nowrap transition-all duration-300 ${
                            isCollapsed ? "w-0 opacity-0 overflow-hidden" : "w-auto opacity-100"
                          }`}>
                            {item.label}
                          </span>
                        </Link>
                      );
                    })}
                  </nav>
                </div>
              );
            })}
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto bg-[#F8FAFC] p-6 md:p-10 lg:p-14 animate-in fade-in duration-500">
          <Outlet />
        </main>
      </div>
    </div>
  );
}