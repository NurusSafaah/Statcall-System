<?php

namespace App\Http\Controllers;

use App\Models\Reservation;
use App\Models\User;
use App\Services\WhatsAppService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReservationController extends Controller
{
    public function index(Request $request)
    {
        $query = Reservation::with(['service:id,name,slug,form_schema', 'user:id,name,email,phone'])
            ->orderBy('created_at', 'desc');

        $me = $request->user();
        if ($me->isStaff()) {
            // Staf boleh menyaring berdasarkan user_id
            if ($request->filled('user_id')) {
                $query->where('user_id', $request->user_id);
            }
        } else {
            // Pengguna biasa selalu hanya melihat reservasinya sendiri
            $query->where('user_id', $me->id);
        }

        if ($request->filled('service_id')) {
            $query->where('service_id', $request->service_id);
        }

        $reservations = $query->get();
        $reservationIds = $reservations->pluck('id')->all();

        $feedbackMap = collect();
        if (!empty($reservationIds)) {
            $feedbackMap = DB::table('feedback')
                ->whereIn('reservation_id', $reservationIds)
                ->orderBy('id', 'desc')
                ->get()
                ->keyBy('reservation_id');
        }

        $result = $reservations->map(function ($r) use ($feedbackMap) {
            $r->feedback = $feedbackMap->get($r->id);
            return $r;
        });

        return response()->json($result);
    }

    private function formatScheduleIndo(?string $rawDate): string
    {
        if (!$rawDate) {
            return 'Belum ditentukan';
        }

        $ts = strtotime($rawDate);
        if ($ts === false) {
            return $rawDate;
        }

        $days = [
            'Sunday' => 'Minggu',
            'Monday' => 'Senin',
            'Tuesday' => 'Selasa',
            'Wednesday' => 'Rabu',
            'Thursday' => 'Kamis',
            'Friday' => 'Jumat',
            'Saturday' => 'Sabtu',
        ];

        $months = [
            'January' => 'Januari',
            'February' => 'Februari',
            'March' => 'Maret',
            'April' => 'April',
            'May' => 'Mei',
            'June' => 'Juni',
            'July' => 'Juli',
            'August' => 'Agustus',
            'September' => 'September',
            'October' => 'Oktober',
            'November' => 'November',
            'December' => 'Desember',
        ];

        $dayName = $days[date('l', $ts)] ?? date('l', $ts);
        $monthName = $months[date('F', $ts)] ?? date('F', $ts);
        $dayNum = date('j', $ts);
        $yearNum = date('Y', $ts);
        $timeStr = date('H.i', $ts);

        return "{$dayName}, {$dayNum} {$monthName} {$yearNum} pukul {$timeStr}";
    }

    public function store(Request $request, WhatsAppService $wa)
    {
        $validated = $request->validate([
            'service_id' => 'required|exists:services,id',
            'department' => 'nullable|string|max:255',
            'purpose' => 'nullable|string|max:255',
            'material' => 'nullable|string',
            'attachment_url' => 'nullable|string',
            'reservation_date' => 'nullable|date',
            'metode' => 'nullable|string|max:255',
            'location' => 'nullable|string|max:255',
            'number_of_participants' => 'nullable|integer|min:1',
            'dynamic_responses' => 'nullable|array',
        ]);

        $reservation = Reservation::create([
            'user_id' => $request->user()->id, // selalu pemilik token, bukan dari input
            'service_id' => $validated['service_id'],
            'status' => 'pending', // pengguna tidak boleh menentukan status sendiri
            'department' => $validated['department'] ?? '-',
            'purpose' => $validated['purpose'] ?? ($validated['material'] ?? null),
            'material' => $validated['material'] ?? null,
            'attachment_url' => $validated['attachment_url'] ?? null,
            'reservation_date' => $validated['reservation_date'] ?? null,
            'metode' => !empty($validated['metode']) ? $validated['metode'] : 'online',
            'location' => $validated['location'] ?? null,
            'number_of_participants' => $validated['number_of_participants'] ?? 1,
            'dynamic_responses' => $validated['dynamic_responses'] ?? [],
        ]);

        $loaded = $reservation->load(['service:id,name,slug,form_schema', 'user:id,name,email,phone']);

        $serviceName = $loaded->service?->name ?? 'Layanan BPS';
        $serviceSlug = $loaded->service?->slug;
        $requesterName = $loaded->user?->name ?? 'Pemohon';
        $deptName = ($loaded->department && $loaded->department !== '-')
            ? $loaded->department
            : $requesterName;

        $jadwalText = $this->formatScheduleIndo(
            $loaded->reservation_date ? (string) $loaded->reservation_date : null
        );
        $metodeText = strtoupper(trim((string) ($loaded->metode ?: 'ONLINE')));
        $purposeText = trim((string) ($loaded->purpose ?: '-'));
        $participantsCount = max(1, (int) ($loaded->number_of_participants ?: 1));
        $topicText = trim((string) ($loaded->material ?: ($loaded->purpose ?: '-')));

        $frontendBase = rtrim((string) env('APP_FRONTEND_URL', 'http://localhost:8080'), '/');
        $adminDetailUrl = "{$frontendBase}/admin/reservations/{$loaded->id}";
        $userDetailUrl = "{$frontendBase}/reservation/detail/{$loaded->id}";

        // Notifikasi reservasi baru masuk ke admin layanan terkait
        if ($serviceSlug) {
            $adminRole = 'admin_' . $serviceSlug;
            $admins = User::where('level_akses', $adminRole)
                ->whereNotNull('phone')
                ->get();

            $adminMessage = "🔔 *Reservasi Layanan Baru Masuk!*\n\n"
                . "*Layanan:* {$serviceName}\n"
                . "*Instansi/Pemohon:* {$deptName}\n\n"
                . "🗓 *Jadwal Pengajuan:* {$jadwalText}\n"
                . "📍 *Metode:* {$metodeText}\n"
                . "🎯 *Tujuan:* {$purposeText}\n"
                . "👥 *Jumlah Peserta:* {$participantsCount} orang\n"
                . "📚 *Topik:* {$topicText}\n\n"
                . "💻 *Harap segera login untuk menindaklanjuti pengajuan ini:*\n"
                . $adminDetailUrl;

            foreach ($admins as $adm) {
                $wa->send($adm->phone, $adminMessage);
            }
        }

        // Konfirmasi singkat ke pemesan
        if (!empty($loaded->user?->phone)) {
            $userMessage = "✅ *Pengajuan Reservasi Diterima*\n\n"
                . "*Layanan:* {$serviceName}\n"
                . "*Instansi/Pemohon:* {$deptName}\n"
                . "🗓 *Jadwal Pengajuan:* {$jadwalText}\n"
                . "📍 *Metode:* {$metodeText}\n\n"
                . "Pantau status reservasi Anda di:\n"
                . $userDetailUrl;

            $wa->send($loaded->user->phone, $userMessage);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Reservasi berhasil disimpan',
            'id' => $reservation->id,
            'data' => $loaded,
        ], 201);
    }
}