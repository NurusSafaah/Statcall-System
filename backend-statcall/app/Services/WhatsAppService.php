<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class WhatsAppService
{
    private string $endpoint;

    public function __construct()
    {
        $this->endpoint = rtrim((string) env('WA_SERVER_URL', 'http://localhost:3001'), '/') . '/send-notif';
    }

    public function normalizePhone(?string $phone): ?string
    {
        $digits = preg_replace('/\D+/', '', (string) $phone);
        if (!$digits) {
            return null;
        }

        if (str_starts_with($digits, '0')) {
            return '62' . substr($digits, 1);
        }

        return $digits;
    }

    public function formatScheduleIndo(?string $rawDate): string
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

    public function send(?string $phone, string $message): bool
    {
        $normalized = $this->normalizePhone($phone);
        if (!$normalized || trim($message) === '') {
            return false;
        }

        try {
            $response = Http::timeout(10)
                ->acceptJson()
                ->post($this->endpoint, [
                    'phone' => $normalized,
                    'message' => trim($message),
                ]);

            if (!$response->successful()) {
                Log::warning('WAHA merespons gagal', [
                    'phone' => $normalized,
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);
                return false;
            }

            return true;
        } catch (\Throwable $e) {
            Log::error('Gagal menghubungi server WAHA', [
                'phone' => $normalized,
                'error' => $e->getMessage(),
            ]);
            return false;
        }
    }

    public function sendChatWithCooldown(
        int|string $reservationId,
        int|string $recipientId,
        ?string $recipientPhone,
        string $serviceName,
        string $senderName,
        string $previewMessage,
        string $detailUrl,
        int $cooldownMinutes = 20
    ): bool {
        $cacheKey = "wa_chat_cooldown:res_{$reservationId}:to_{$recipientId}";
        if (Cache::has($cacheKey)) {
            return false;
        }

        $shortPreview = mb_strlen($previewMessage) > 120
            ? mb_substr($previewMessage, 0, 120) . '...'
            : $previewMessage;

        $text = "💬 *Pesan Chat Baru Masuk!*\n\n"
            . "*Layanan:* {$serviceName}\n"
            . "*Dari:* {$senderName}\n\n"
            . "✉️ *Isi Pesan:* \"{$shortPreview}\"\n\n"
            . "💻 *Balas melalui tautan berikut:*\n"
            . $detailUrl;

        $sent = $this->send($recipientPhone, $text);
        if ($sent) {
            Cache::put($cacheKey, now()->toIso8601String(), now()->addMinutes($cooldownMinutes));
        }

        return $sent;
    }
}