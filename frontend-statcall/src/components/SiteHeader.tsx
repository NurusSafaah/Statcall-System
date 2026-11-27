import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, LayoutDashboard, LogIn, ShieldCheck, ClipboardList, User, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth"; // Pastikan path ini benar
import { useRole } from "@/hooks/use-role";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import bpsLogo from "@/assets/bps-logo.png";

export function SiteHeader() {
  const { user, loading, logout } = useAuth(); // Kita ambil 'logout' dari hook baru
  const { isOperator, isAnyAdmin } = useRole();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout(); // Memanggil fungsi logout yang menghapus localStorage dan state
    navigate({ to: "/" });
  };

  // Logika nama: User dari Laravel biasanya punya properti 'name'
  const displayName = user?.name || user?.email?.split("@")[0] || "User";

  const getInitials = (name: string) => {
    return name
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .substring(0, 2) || "U";
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
      <div className="container max-w-7xl mx-auto flex h-16 items-center justify-between px-4 md:px-8">
        
        {/* LOGO BPS */}
        <Link to="/" className="flex items-center gap-2.5 transition-transform hover:scale-[1.02] active:scale-95">
          <img src={bpsLogo} alt="Logo BPS Kota Surabaya" className="h-9 sm:h-10 w-auto object-contain" />
          <div className="flex flex-col justify-center">
            <span className="text-sm sm:text-base font-bold text-foreground leading-tight">
              BPS Kota Surabaya
            </span>
            <span className="text-[10px] sm:text-xs font-medium text-muted-foreground leading-tight">
              Reservasi Layanan Online
            </span>
          </div>
        </Link>

        {/* MENU TENGAH (DESKTOP) */}
        <nav className="hidden items-center gap-6 md:flex">
          {!isAnyAdmin && (
            <>
              <Link 
                to="/" 
                activeOptions={{ exact: true }} 
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary" 
                activeProps={{ className: "text-primary font-bold" }}
              >
                Beranda
              </Link>
              <Link 
                to="/services" 
                className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary" 
                activeProps={{ className: "text-primary font-bold" }}
              >
                Layanan
              </Link>
              {user && (
                <Link 
                  to="/dashboard" 
                  className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary" 
                  activeProps={{ className: "text-primary font-bold" }}
                >
                  Dashboard
                </Link>
              )}
            </>
          )}
        </nav>

        {/* BAGIAN KANAN: AUTH & USER MENU */}
        <div className="flex items-center gap-3">
          {loading ? (
            <div className="h-9 w-24 animate-pulse rounded-md bg-muted" />
          ) : user ? (
            <>
              {/* TOMBOL KHUSUS ROLE */}
              <div className="hidden sm:flex items-center gap-2">
                {isAnyAdmin ? (
                  <Button asChild variant="outline" size="sm" className="font-semibold border-primary/20 bg-primary/5 hover:bg-primary/10">
                    <Link to="/admin"><ShieldCheck className="mr-2 h-4 w-4 text-primary" />Panel Admin</Link>
                  </Button>
                ) : isOperator ? (
                  <Button asChild variant="outline" size="sm" className="font-semibold border-primary/20 bg-primary/5 hover:bg-primary/10">
                    <Link to="/admin"><ClipboardList className="mr-2 h-4 w-4 text-primary" />Penugasan</Link>
                  </Button>
                ) : null}
              </div>

              {/* USER DROPDOWN */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-10 flex items-center gap-2 px-2 hover:bg-muted/50 rounded-full transition-all">
                    <Avatar className="h-8 w-8 border border-border shadow-sm">
                      <AvatarFallback className="bg-primary text-primary-foreground text-[10px] font-bold">
                        {getInitials(displayName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="hidden md:flex flex-col items-start text-left">
                      <p className="text-xs font-bold leading-none truncate max-w-25">
                        {displayName.split(" ")[0]}
                      </p>
                      <p className="text-[10px] text-muted-foreground leading-tight">
                        {isAnyAdmin ? "Administrator" : isOperator ? "Operator" : "Masyarakat"}
                      </p>
                    </div>
                    <ChevronDown className="h-3 w-3 text-muted-foreground ml-1" />
                  </Button>
                </DropdownMenuTrigger>
                
                <DropdownMenuContent align="end" className="w-56 mt-2 p-1.5 shadow-xl border-border/50">
                  <DropdownMenuLabel className="font-normal p-3">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-bold leading-none">{displayName}</p>
                      <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  
                  <DropdownMenuSeparator className="bg-border/50" />
                  
                  <DropdownMenuItem asChild className="cursor-pointer py-2.5 text-foreground">
                    <Link to="/profile" className="flex w-full items-center">
                      <User className="mr-3 h-4 w-4 text-muted-foreground" />
                      <span>Profil Saya</span>
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="bg-border/50" />
                  
                  <DropdownMenuItem 
                    onClick={handleLogout} 
                    className="cursor-pointer py-2.5 text-destructive focus:bg-destructive/10 focus:text-destructive"
                  >
                    <LogOut className="mr-3 h-4 w-4" />
                    <span className="font-semibold">Keluar</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Button asChild variant="ghost" size="sm" className="font-semibold hidden sm:flex">
                <Link to="/auth"><LogIn className="mr-2 h-4 w-4" />Masuk</Link>
              </Button>
              <Button asChild size="sm" className="font-bold px-5 shadow-lg shadow-primary/20">
                <Link to="/auth" search={{ mode: "register" }}>Daftar</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-secondary/30 py-8 mt-12">
      <div className="container mx-auto px-4 text-center text-sm text-muted-foreground font-medium">
        © {new Date().getFullYear()} Badan Pusat Statistik Kota Surabaya. <br className="sm:hidden" />
        <span className="hidden sm:inline"> | </span> Mendukung Satu Data Indonesia.
      </div>
    </footer>
  );
}