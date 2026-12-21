// Menambahkan token login (Bearer) secara otomatis ke setiap request fetch
// yang ditujukan ke API Laravel, sehingga tidak perlu mengubah tiap halaman.
// Sementara dipakai sebagai solusi cepat; nanti bisa diganti fungsi apiFetch khusus.

export const API_BASE = "http://localhost:8000/api";
const TOKEN_KEY = "auth_token";

export function getToken(): string | null {
  try {
    return typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // abaikan jika penyimpanan tidak tersedia
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // abaikan jika penyimpanan tidak tersedia
  }
}

// Endpoint yang boleh dipanggil tanpa token dan tidak memicu logout otomatis
const PUBLIC_PATHS = ["/login", "/register", "/auth/google"];

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

if (typeof window !== "undefined" && !(window as any).__authFetchPatched) {
  (window as any).__authFetchPatched = true;
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = requestUrl(input);

    // Hanya request ke API kita yang diberi token
    if (!url.startsWith(API_BASE)) {
      return originalFetch(input, init);
    }

    const token = getToken();
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const response = await originalFetch(input, { ...init, headers });

    // Token kedaluwarsa atau dicabut: keluarkan pengguna dan arahkan ke halaman login
    const path = url.slice(API_BASE.length).split("?")[0];
    const isPublic = PUBLIC_PATHS.includes(path);
    if (response.status === 401 && token && !isPublic) {
      clearToken();
      localStorage.removeItem("user_session");
      if (!window.location.pathname.startsWith("/auth")) {
        window.location.href = "/auth?mode=login";
      }
    }

    return response;
  };
}