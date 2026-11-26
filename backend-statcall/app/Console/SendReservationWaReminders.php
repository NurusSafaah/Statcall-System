<?php

namespace App\Console\Commands;

use App\Models\Reservation;
use App\Models\User;
use App\Services\WhatsAppService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class SendReservationWaReminders extends Command
{
    protected $signature = 'wa:send-reminders';
    protected $description = 'Kirim notifikasi WA reminder H-1 jadwal reservasi dan H+2 notulensi belum terisi';

    private function resolveDisplayInstansi(Reservation $res): string
    {
        if (!empty($res->department) && $res->department !== '-') {
            return (string) $res->department;
        }

        return $res->user?->name ?: 'Pemohon';
    }

    public function handle(WhatsAppService $wa): int
    {
        $frontendUrl = rtrim((string) env('APP_FRONTEND_URL', 'http://localhost:5173'), '/');
        $today = now()->toDateString();
        $tomorrow = now()->addDay()->toDateString();
        $twoDaysAgoCutoff = now()->subDays(2);

        // 1. Reminder H-1 jadwal reservasi
        $upcomingReservations = Reservation::with(['service', 'user', 'operator'])
            ->whereIn('status', ['pending', 'process', 'on_going'])
            ->get();

        foreach ($upcomingReservations as $res) {
            $assignment = DB::table('reservation_assignments')
                ->where('reservation_id', $res->id)
                ->first();

            $effectiveSchedule = $assignment?->schedule_fix ?: $res->reservation_date;
            if (!$effectiveSchedule) {
                continue;
            }

            $scheduleDate = date('Y-m-d', strtotime((string) $effectiveSchedule));
            if ($scheduleDate !== $tomorrow) {
                continue;
            }

            $cacheKey = "wa_reminder_h1:res_{$res->id}:date_{$today}";
            if (Cache::has($cacheKey)) {
                continue;
            }

            $serviceName = $res->service?->name ?? 'Layanan BPS';
            $instansiName = $this->resolveDisplayInstansi($res);
            $formattedTime = $wa->formatScheduleIndo((string) $effectiveSchedule);
            $metodeText = strtoupper(trim((string) ($res->metode ?: 'ONLINE')));
            $detailUrl = "{$frontendUrl}/reservation/detail/{$res->id}";

            $sentAny = false;

            if (!empty($res->user?->phone)) {
                $userReminderMsg = "⏰ *Pengingat Jadwal Reservasi (H-1)!*\n\n"
                    . "*Layanan:* {$serviceName}\n"
                    . "*Instansi/Pemohon:* {$instansiName}\n\n"
                    . "🗓 *Jadwal Pelaksanaan:* {$formattedTime}\n"
                    . "📍 *Metode:* {$metodeText}\n\n"
                    . "💻 *Lihat detail reservasi melalui tautan berikut:*\n"
                    . $detailUrl;

                $ok = $wa->send($res->user->phone, $userReminderMsg);
                $sentAny = $sentAny || $ok;
            }

            if (!empty($res->operator?->phone)) {
                $opReminderMsg = "⏰ *Pengingat Tugas Reservasi (H-1)!*\n\n"
                    . "*Layanan:* {$serviceName}\n"
                    . "*Instansi/Pemohon:* {$instansiName}\n\n"
                    . "🗓 *Jadwal Pelaksanaan:* {$formattedTime}\n"
                    . "📍 *Metode:* {$metodeText}\n\n"
                    . "💻 *Buka detail penugasan melalui tautan berikut:*\n"
                    . $detailUrl;

                $ok = $wa->send($res->operator->phone, $opReminderMsg);
                $sentAny = $sentAny || $ok;
            }

            if ($sentAny) {
                Cache::put($cacheKey, true, now()->addHours(36));
            }
        }

        // 2. Reminder H+2 pengisian notulensi yang belum diisi
        $completedMissingNotulensi = Reservation::with(['service', 'user', 'operator'])
            ->where('status', 'completed')
            ->where('updated_at', '<=', $twoDaysAgoCutoff)
            ->where(function ($q) {
                $q->whereNull('notulensi_text')
                    ->orWhere('notulensi_text', '')
                    ->orWhereNull('notulensi_file')
                    ->orWhere('notulensi_file', '');
            })
            ->get();

        $notulensiUrl = "{$frontendUrl}/admin/notulensi";

        foreach ($completedMissingNotulensi as $res) {
            $cacheKey = "wa_reminder_notulensi_h2:res_{$res->id}:date_{$today}";
            if (Cache::has($cacheKey)) {
                continue;
            }

            $serviceName = $res->service?->name ?? 'Layanan BPS';
            $instansiName = $this->resolveDisplayInstansi($res);
            $recipients = collect();

            if ($res->operator && !empty($res->operator->phone)) {
                $recipients->push($res->operator);
            }

            if ($res->service?->slug) {
                $admins = User::where('level_akses', 'admin_' . $res->service->slug)
                    ->whereNotNull('phone')
                    ->get();
                $recipients = $recipients->concat($admins);
            }

            $notulensiReminderMsg = "⚠️ *Pengingat Notulensi Belum Terisi (H+2)!*\n\n"
                . "*Layanan:* {$serviceName}\n"
                . "*Instansi/Pemohon:* {$instansiName}\n\n"
                . "📝 *Notulensi untuk reservasi yang telah selesai ini belum lengkap. Mohon segera diisi melalui tautan berikut:*\n"
                . $notulensiUrl;

            $sentAny = false;
            foreach ($recipients->unique('id') as $staff) {
                $ok = $wa->send($staff->phone, $notulensiReminderMsg);
                $sentAny = $sentAny || $ok;
            }

            if ($sentAny) {
                Cache::put($cacheKey, true, now()->addHours(36));
            }
        }

        $this->info('Proses reminder WA H-1 dan H+2 selesai.');
        return self::SUCCESS;
    }
}