// src/lib/whatsapp.ts

export const sendWAtoAdmin = async (serviceSlug: string, message: string) => {
  try {
    const targetRole = `admin_${serviceSlug}`;
    console.log(`DEBUG: Mencari admin dengan jabatan: ${targetRole}`);

    const response = await fetch("http://localhost:8000/api/admin/users", {
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      console.error("DEBUG: Error saat mengambil daftar user dari API:", response.status);
      return;
    }

    const usersList = await response.json();
    const admins = Array.isArray(usersList)
      ? usersList.filter((u: any) => (u?.level_akses || u?.role) === targetRole)
      : [];

    console.log("DEBUG: Admin yang ditemukan:", admins);

    if (admins.length === 0) {
      console.log(
        `DEBUG: Belum ada user yang ditugaskan sebagai ${targetRole}. WA dibatalkan.`
      );
      return;
    }

    for (const admin of admins) {
      const phone = admin?.phone;
      if (phone) {
        await fetch("http://localhost:3001/send-notif", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, message }),
        }).catch((err) => console.error("DEBUG: Request ke API WA gagal:", err));
      }
    }
  } catch (err) {
    console.error("Gagal kirim WA ke Admin:", err);
  }
};

export const sendWAtoOperator = async (phone: string, message: string) => {
  try {
    await fetch("http://localhost:3001/send-notif", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, message }),
    });
  } catch (err) {
    console.error("Gagal kirim WA ke Operator:", err);
  }
};