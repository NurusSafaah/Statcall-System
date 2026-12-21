<?php

namespace App\Http\Controllers;

use App\Models\Reservation;
use App\Models\User;
use App\Models\Message;
use App\Services\WhatsAppService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminController extends Controller
{
    private function resolveScopedServiceSlug(Request $request): ?string
    {
        if ($request->filled('service_slug')) {
            return $request->service_slug;
        }

        if ($request->filled('user_id')) {
            $reqUser = User::find($request->user_id);
            if ($reqUser && str_starts_with((string) $reqUser->level_akses, 'admin_')) {
                return substr($reqUser->level_akses, 6);
            }
        }

        return null;
    }

    // Pemilik reservasi atau staf saja yang boleh mengakses
    private function canAccessReservation(Request $request, ?Reservation $reservation): bool
    {
        $me = $request->user();
        if (!$me || !$reservation) return false;
        return $me->isStaff() || (string) $reservation->user_id === (string) $me->id;
    }

    private function normalizeDateTime(string $rawDate): string
    {
        $ts = strtotime($rawDate);
        return $ts !== false ? date('Y-m-d H:i:s', $ts) : $rawDate;
    }

    private function frontendBaseUrl(): string
    {
        return rtrim((string) env('APP_FRONTEND_URL', 'http://localhost:5173'), '/');
    }

    private function frontendDetailUrl(int|string $id): string
    {
        return $this->frontendBaseUrl() . "/reservation/detail/{$id}";
    }

    private function resolveDisplayInstansi(Reservation $reservation): string
    {
        if (!empty($reservation->department) && $reservation->department !== '-') {
            return (string) $reservation->department;
        }

        return $reservation->user?->name ?: 'Pemohon';
    }

    // ==========================================
    // 1. DASHBOARD STATISTIK
    // ==========================================
    public function dashboardStats(Request $request)
    {
        $query = DB::table('reservations as r')
            ->leftJoin('services as s', 'r.service_id', '=', 's.id')
            ->leftJoin('users as op', 'r.operator_id', '=', 'op.id')
            ->leftJoin('feedback as f', 'r.id', '=', 'f.reservation_id')
            ->select(
                'r.id', 'r.status', 'r.department', 'r.created_at', 'r.operator_id',
                's.id as service_id', 's.name as service_name', 's.slug as service_slug',
                'op.name as operator_name',
                'f.rating'
            );

        $scopedSlug = $this->resolveScopedServiceSlug($request);
        if ($request->has('operator_id')) {
            $query->where('r.operator_id', $request->operator_id);
        } elseif ($scopedSlug) {
            $query->where('s.slug', $scopedSlug);
        }

        return response()->json($query->orderBy('r.created_at', 'desc')->get());
    }

    // ==========================================
    // 2. MANAJEMEN RESERVASI (TABEL AKTIF)
    // ==========================================
    public function getReservations(Request $request)
    {
        $statusStr = $request->get('statuses', 'pending,process,on_going');
        $statuses = explode(',', $statusStr);

        $query = Reservation::with(['service:id,name,slug,form_schema', 'user:id,name,email', 'operator:id,name,email,phone'])
            ->whereIn('status', $statuses);

        $scopedSlug = $this->resolveScopedServiceSlug($request);
        if ($request->has('operator_id')) {
            $query->where('operator_id', $request->operator_id);
        } elseif ($scopedSlug) {
            $query->whereHas('service', function ($q) use ($scopedSlug) {
                $q->where('slug', $scopedSlug);
            });
        }

        $reservations = $query->orderBy('created_at', 'desc')->get()->map(function ($r) {
            $r->profiles = ['name' => $r->user?->name, 'email' => $r->user?->email];
            $r->services = $r->service;
            return $r;
        });

        return response()->json($reservations);
    }

    // ==========================================
    // 3. DETAIL RESERVASI & PENUGASAN (ASSIGN)
    // ==========================================
    public function getReservationDetail(Request $request, $id)
    {
        $reservation = Reservation::with(['service', 'user', 'operator'])->find($id);
        if (!$reservation) {
            return response()->json(['message' => 'Not found'], 404);
        }
        if (!$this->canAccessReservation($request, $reservation)) {
            return response()->json(['message' => 'Akses ditolak'], 403);
        }

        $assignment = DB::table('reservation_assignments')->where('reservation_id', $id)->first();
        $feedback = DB::table('feedback')->where('reservation_id', $id)->orderBy('id', 'desc')->first();
        $messages = Message::where('reservation_id', $id)->orderBy('created_at', 'asc')->get();

        $masterRoles = DB::table('master_roles')->pluck('display_name', 'role_name');

        $staffs = DB::table('users')
            ->select('id', 'name', 'level_akses')
            ->get()
            ->keyBy('id')
            ->map(function ($user) {
                return ['name' => $user->name, 'role' => $user->level_akses];
            });

        $d = new \DateTime();
        $d->modify('Monday this week');
        $monday = $d->format('Y-m-d');

        $schedule = DB::table('operator_schedules')
            ->where('week_start', $monday)
            ->first();

        if (!$schedule) {
            $schedule = DB::table('operator_schedules')
                ->where('week_start', '<=', $monday)
                ->orderBy('week_start', 'desc')
                ->first();
        }

        $activeTeam = null;
        $dutyOperatorIds = [];

        if ($schedule) {
            $activeTeam = DB::table('teams')->where('id', $schedule->team_id)->first();
            $dutyOperatorIds = DB::table('team_members')
                ->where('team_id', $schedule->team_id)
                ->pluck('user_id')
                ->map(fn ($v) => (int) $v)
                ->toArray();
        }

        $includedIds = $dutyOperatorIds;
        if (!empty($reservation->operator_id) && !in_array((int) $reservation->operator_id, $includedIds, true)) {
            $includedIds[] = (int) $reservation->operator_id;
        }
        if ($assignment && !empty($assignment->admin_id) && !in_array((int) $assignment->admin_id, $includedIds, true)) {
            $includedIds[] = (int) $assignment->admin_id;
        }

        if ($schedule && !empty($includedIds)) {
            $availableOperators = User::whereIn('id', $includedIds)
                ->where('level_akses', 'operator')
                ->select('id', 'id as user_id', 'name', 'email', 'phone')
                ->orderBy('name', 'asc')
                ->get()
                ->map(function ($op) use ($dutyOperatorIds, $activeTeam) {
                    $op->is_on_duty = in_array((int) $op->id, $dutyOperatorIds, true);
                    $op->team_name = $activeTeam?->name;
                    return $op;
                });
        } else {
            $availableOperators = collect([]);
        }

        return response()->json([
            'reservation' => $reservation,
            'profile' => $reservation->user,
            'assignment' => $assignment,
            'feedback' => $feedback,
            'messages' => $messages,
            'master_roles_map' => $masterRoles,
            'staff_map' => $staffs,
            'week_start' => $monday,
            'active_team_on_duty' => $activeTeam,
            'available_operators' => $availableOperators,
        ]);
    }

    public function updateStatus(Request $request, $id, WhatsAppService $wa)
    {
        $reservation = Reservation::with(['service', 'user', 'operator'])->find($id);
        if (!$reservation) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $newStatus = (string) $request->status;
        $prevStatus = (string) $reservation->status;
        $reservation->update(['status' => $newStatus]);

        if ($newStatus === 'completed' && $prevStatus !== 'completed') {
            $serviceName = $reservation->service?->name ?? 'Layanan BPS';
            $instansiName = $this->resolveDisplayInstansi($reservation);
            $detailUrl = $this->frontendDetailUrl($reservation->id);
            $notulensiUrl = $this->frontendBaseUrl() . "/admin/notulensi";

            // Anjuran mengisi testimoni untuk masyarakat/pemesan
            if (!empty($reservation->user?->phone)) {
                $userMsg = "🎉 *Layanan Reservasi Telah Selesai!*\n\n"
                    . "*Layanan:* {$serviceName}\n"
                    . "*Instansi/Pemohon:* {$instansiName}\n\n"
                    . "📝 *Mohon bantuannya untuk mengisi testimoni & rating pelayanan melalui tautan berikut:*\n"
                    . $detailUrl;

                $wa->send($reservation->user->phone, $userMsg);
            }

            // Anjuran mengisi notulensi untuk operator & admin layanan
            $recipients = collect();
            if ($reservation->operator && !empty($reservation->operator->phone)) {
                $recipients->push($reservation->operator);
            }

            $serviceSlug = $reservation->service?->slug;
            if ($serviceSlug) {
                $admins = User::where('level_akses', 'admin_' . $serviceSlug)
                    ->whereNotNull('phone')
                    ->get();
                $recipients = $recipients->concat($admins);
            }

            $staffMsg = "📋 *Reservasi Selesai — Anjuran Isi Notulensi!*\n\n"
                . "*Layanan:* {$serviceName}\n"
                . "*Instansi/Pemohon:* {$instansiName}\n\n"
                . "📝 *Harap segera melengkapi notulensi layanan pada tautan berikut:*\n"
                . $notulensiUrl;

            foreach ($recipients->unique('id') as $staff) {
                $wa->send($staff->phone, $staffMsg);
            }
        }

        return response()->json(['message' => 'Status updated']);
    }

    public function cancelReservation(Request $request, $id)
    {
        $reservation = Reservation::find($id);
        if (!$reservation) {
            return response()->json(['message' => 'Not found'], 404);
        }
        if (!$this->canAccessReservation($request, $reservation)) {
            return response()->json(['message' => 'Akses ditolak'], 403);
        }

        $reservation->update([
            'status' => 'cancelled',
            'cancel_reason' => $request->cancel_reason,
            'cancel_proof' => $request->cancel_proof,
            'cancelled_by' => $request->user()->id, // dari token, bukan dari input
        ]);
        return response()->json(['message' => 'Cancelled']);
    }

    public function updateSchedule(Request $request, $id, WhatsAppService $wa)
    {
        $validated = $request->validate([
            'reservation_date' => 'required|date',
            'schedule_fix' => 'nullable|date',
            'status' => 'nullable|string|max:50',
            'user_id' => 'nullable',
            'is_change_request' => 'nullable|boolean',
        ]);

        $reservation = Reservation::with(['service', 'user', 'operator'])->find($id);
        if (!$reservation) {
            return response()->json(['message' => 'Reservasi tidak ditemukan'], 404);
        }

        $parsedDate = $this->normalizeDateTime($validated['reservation_date']);
        $fixDate = !empty($validated['schedule_fix'])
            ? $this->normalizeDateTime($validated['schedule_fix'])
            : $parsedDate;

        $updatePayload = [
            'reservation_date' => $parsedDate,
        ];
        if (!empty($validated['status'])) {
            $updatePayload['status'] = $validated['status'];
        }
        $reservation->update($updatePayload);

        $existing = DB::table('reservation_assignments')->where('reservation_id', $id)->first();
        $resolvedUserId = $validated['user_id']
            ?? ($existing?->user_id ?? ($reservation->operator_id ?? $reservation->user_id));

        if ($existing) {
            $updateAssign = [
                'schedule_fix' => $fixDate,
                'updated_at' => now(),
            ];
            if (empty($existing->user_id) && !empty($resolvedUserId)) {
                $updateAssign['user_id'] = $resolvedUserId;
            }
            DB::table('reservation_assignments')->where('reservation_id', $id)->update($updateAssign);
        } else {
            DB::table('reservation_assignments')->insert([
                'reservation_id' => $id,
                'user_id' => $resolvedUserId,
                'admin_id' => $reservation->operator_id,
                'schedule_fix' => $fixDate,
                'status' => 'approved',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $reservation->refresh()->load(['service', 'user', 'operator']);

        $serviceName = $reservation->service?->name ?? 'Layanan BPS';
        $instansiName = $this->resolveDisplayInstansi($reservation);
        $detailUrl = $this->frontendDetailUrl($reservation->id);
        $formattedFix = $wa->formatScheduleIndo($fixDate);
        $metodeText = strtoupper(trim((string) ($reservation->metode ?: 'ONLINE')));
        $isChangeRequest = filter_var($validated['is_change_request'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if (!empty($reservation->user?->phone)) {
            if ($isChangeRequest) {
                $userMsg = "🔄 *Permintaan / Penyesuaian Jadwal!*\n\n"
                    . "*Layanan:* {$serviceName}\n"
                    . "*Instansi/Pemohon:* {$instansiName}\n\n"
                    . "🗓 *Usulan Jadwal Baru:* {$formattedFix}\n"
                    . "📍 *Metode:* {$metodeText}\n\n"
                    . "💻 *Silakan cek dan konfirmasi jadwal melalui tautan berikut:*\n"
                    . $detailUrl;
            } else {
                $userMsg = "📅 *Jadwal Reservasi Ditetapkan (FIX)!*\n\n"
                    . "*Layanan:* {$serviceName}\n"
                    . "*Instansi/Pemohon:* {$instansiName}\n\n"
                    . "🗓 *Jadwal Pelaksanaan:* {$formattedFix}\n"
                    . "📍 *Metode:* {$metodeText}\n\n"
                    . "💻 *Lihat detail reservasi melalui tautan berikut:*\n"
                    . $detailUrl;
            }

            $wa->send($reservation->user->phone, $userMsg);
        }

        if (!$isChangeRequest && !empty($reservation->operator?->phone)) {
            $opMsg = "📅 *Jadwal Fix Penugasan Reservasi!*\n\n"
                . "*Layanan:* {$serviceName}\n"
                . "*Instansi/Pemohon:* {$instansiName}\n\n"
                . "🗓 *Jadwal Pelaksanaan:* {$formattedFix}\n"
                . "📍 *Metode:* {$metodeText}\n\n"
                . "💻 *Buka detail penugasan melalui tautan berikut:*\n"
                . $detailUrl;

            $wa->send($reservation->operator->phone, $opMsg);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Jadwal resmi diperbarui',
            'data' => $reservation->fresh(),
        ]);
    }

    public function assignOperator(Request $request, $id, WhatsAppService $wa)
    {
        $request->validate([
            'admin_id' => 'required',
            'link_meeting' => 'nullable|string|max:500',
            'schedule_fix' => 'nullable|date',
            'user_id' => 'nullable',
        ]);

        $reservation = Reservation::with(['service', 'user'])->find($id);
        if (!$reservation) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $existing = DB::table('reservation_assignments')->where('reservation_id', $id)->first();
        $scheduleFix = $request->filled('schedule_fix')
            ? $this->normalizeDateTime($request->schedule_fix)
            : ($existing?->schedule_fix ?? $reservation->reservation_date);

        $resolvedUserId = $request->input('user_id')
            ?? ($existing?->user_id ?? ($request->admin_id ?? $reservation->user_id));

        DB::table('reservation_assignments')->updateOrInsert(
            ['reservation_id' => $id],
            [
                'user_id' => $resolvedUserId,
                'admin_id' => $request->admin_id,
                'link_meeting' => $request->link_meeting ?? ($existing?->link_meeting ?? null),
                'schedule_fix' => $scheduleFix,
                'status' => 'approved',
                'created_at' => $existing?->created_at ?? now(),
                'updated_at' => now(),
            ]
        );

        Reservation::where('id', $id)->update([
            'operator_id' => $request->admin_id,
            'status' => $reservation->status === 'pending' ? 'process' : $reservation->status,
        ]);

        $operator = User::find($request->admin_id);
        $serviceName = $reservation->service?->name ?? 'Layanan BPS';
        $instansiName = $this->resolveDisplayInstansi($reservation);
        $detailUrl = $this->frontendDetailUrl($reservation->id);
        $jadwalText = $wa->formatScheduleIndo($scheduleFix ? (string) $scheduleFix : null);
        $metodeText = strtoupper(trim((string) ($reservation->metode ?: 'ONLINE')));
        $purposeText = trim((string) ($reservation->purpose ?: '-'));
        $participantsCount = max(1, (int) ($reservation->number_of_participants ?: 1));
        $topicText = trim((string) ($reservation->material ?: ($reservation->purpose ?: '-')));

        if ($operator && !empty($operator->phone)) {
            $msg = "👨‍💼 *Penugasan Reservasi Baru!*\n\n"
                . "*Layanan:* {$serviceName}\n"
                . "*Instansi/Pemohon:* {$instansiName}\n\n"
                . "🗓 *Jadwal:* {$jadwalText}\n"
                . "📍 *Metode:* {$metodeText}\n"
                . "🎯 *Tujuan:* {$purposeText}\n"
                . "👥 *Jumlah Peserta:* {$participantsCount} orang\n"
                . "📚 *Topik:* {$topicText}\n";

            if (!empty($request->link_meeting)) {
                $msg .= "🔗 *Link Meeting:* {$request->link_meeting}\n";
            }

            $msg .= "\n💻 *Silakan tindaklanjuti melalui tautan berikut:*\n"
                . $detailUrl;

            $wa->send($operator->phone, $msg);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Operator berhasil ditugaskan',
            'operator' => $operator,
        ]);
    }

    public function updateNotulensi(Request $request, $id)
    {
        Reservation::where('id', $id)->update([
            'notulensi_text' => $request->notulensi_text,
            'notulensi_file' => $request->notulensi_file,
        ]);
        return response()->json(['message' => 'Notulensi updated']);
    }

    public function sendMessage(Request $request, $id, WhatsAppService $wa)
    {
        $validated = $request->validate([
            'content' => 'required|string|max:5000',
        ]);

        $reservation = Reservation::with(['service', 'user', 'operator'])->find($id);
        if (!$reservation) {
            return response()->json(['message' => 'Not found'], 404);
        }
        if (!$this->canAccessReservation($request, $reservation)) {
            return response()->json(['message' => 'Akses ditolak'], 403);
        }

        $sender = $request->user(); // pengirim selalu pemilik token

        $message = Message::create([
            'reservation_id' => $id,
            'sender_id' => $sender->id,
            'content' => $validated['content'],
        ]);

        if ($reservation && $sender) {
            $detailUrl = $this->frontendDetailUrl($reservation->id);
            $serviceName = $reservation->service?->name ?? 'Layanan BPS';

            if ((string) $sender->id === (string) $reservation->user_id) {
                $recipient = $reservation->operator;
            } else {
                $recipient = $reservation->user;
            }

            if ($recipient && !empty($recipient->phone) && (string) $recipient->id !== (string) $sender->id) {
                $wa->sendChatWithCooldown(
                    $reservation->id,
                    $recipient->id,
                    $recipient->phone,
                    $serviceName,
                    $sender->name ?? 'Pengguna',
                    $validated['content'],
                    $detailUrl,
                    20
                );
            }
        }

        return response()->json($message);
    }

    public function deleteReservation($id)
    {
        Reservation::destroy($id);
        return response()->json(['message' => 'Deleted']);
    }

    // ==========================================
    // 4. RIWAYAT, NOTULENSI, FEEDBACK (DATATABLES)
    // ==========================================
    private function baseQueryHelper($request)
    {
        $query = Reservation::with(['service:id,name,slug', 'user:id,name', 'operator:id,name']);

        $scopedSlug = $this->resolveScopedServiceSlug($request);
        if ($request->has('operator_id')) {
            $query->where('operator_id', $request->operator_id);
        } elseif ($scopedSlug) {
            $query->whereHas('service', function ($q) use ($scopedSlug) {
                $q->where('slug', $scopedSlug);
            });
        }

        if ($request->has('search') && $request->search != '') {
            $query->where('department', 'like', '%' . $request->search . '%');
        }

        return $query;
    }

    public function getHistory(Request $request)
    {
        $query = $this->baseQueryHelper($request);

        if ($request->has('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        } else {
            $query->whereIn('status', ['completed', 'cancelled']);
        }

        $sortOrder = $request->get('sort_order', 'desc');
        $limit = $request->get('limit', 10);

        $data = $query->orderBy('created_at', $sortOrder)->paginate($limit);

        $formatted = collect($data->items())->map(function ($r) {
            $r->users = ['name' => $r->user?->name];
            $r->operator = ['name' => $r->operator?->name];
            $r->services = $r->service;
            return $r;
        });

        return response()->json(['data' => $formatted, 'total' => $data->total()]);
    }

    public function getNotulensi(Request $request)
    {
        $query = $this->baseQueryHelper($request)->where('status', 'completed');

        if ($request->has('fill_status')) {
            if ($request->fill_status === 'filled') {
                $query->whereNotNull('notulensi_text')->whereNotNull('notulensi_file');
            } elseif ($request->fill_status === 'empty') {
                $query->where(function ($q) {
                    $q->whereNull('notulensi_text')->orWhereNull('notulensi_file');
                });
            }
        }

        $sortOrder = $request->get('sort_order', 'desc');
        $limit = $request->get('limit', 10);

        $data = $query->orderBy('created_at', $sortOrder)->paginate($limit);

        $formatted = collect($data->items())->map(function ($r) {
            $r->users = ['name' => $r->user?->name];
            $r->operator = ['name' => $r->operator?->name];
            $r->services = $r->service;
            return $r;
        });

        return response()->json(['data' => $formatted, 'total' => $data->total()]);
    }

    public function getFeedback(Request $request)
    {
        $query = DB::table('feedback as f')
            ->join('reservations as r', 'f.reservation_id', '=', 'r.id')
            ->leftJoin('services as s', 'r.service_id', '=', 's.id')
            ->leftJoin('users as u', 'r.user_id', '=', 'u.id')
            ->leftJoin('users as op', 'r.operator_id', '=', 'op.id')
            ->select(
                'f.id', 'f.reservation_id', 'f.rating', 'f.testimony_user', 'f.created_at',
                'r.department', 'r.user_id', 'r.operator_id',
                's.name as service_name', 's.slug as service_slug',
                'u.name as user_name', 'op.name as operator_name'
            );

        $scopedSlug = $this->resolveScopedServiceSlug($request);
        if ($request->has('operator_id')) {
            $query->where('r.operator_id', $request->operator_id);
        } elseif ($scopedSlug) {
            $query->where('s.slug', $scopedSlug);
        }

        if ($request->has('rating') && $request->rating !== 'all') {
            $query->where('f.rating', $request->rating);
        }

        if ($request->has('search') && $request->search != '') {
            $query->where('f.testimony_user', 'like', '%' . $request->search . '%');
        }

        $sortOrder = $request->get('sort_order', 'desc');
        $limit = $request->get('limit', 10);

        $data = $query->orderBy('f.created_at', $sortOrder)->paginate($limit);

        $formatted = collect($data->items())->map(function ($f) {
            return [
                'id' => $f->id,
                'reservation_id' => $f->reservation_id,
                'rating' => $f->rating,
                'testimony_user' => $f->testimony_user,
                'created_at' => $f->created_at,
                'reservations' => [
                    'department' => $f->department,
                    'user_id' => $f->user_id,
                    'operator_id' => $f->operator_id,
                    'services' => ['name' => $f->service_name, 'slug' => $f->service_slug]
                ],
                'users' => ['name' => $f->user_name],
                'operator' => ['name' => $f->operator_name]
            ];
        });

        return response()->json(['data' => $formatted, 'total' => $data->total()]);
    }

    public function getReservationFeedback(Request $request, $id)
    {
        $reservation = Reservation::find($id);
        if (!$this->canAccessReservation($request, $reservation)) {
            return response()->json(['message' => 'Akses ditolak'], 403);
        }

        $feedback = DB::table('feedback')
            ->where('reservation_id', $id)
            ->orderBy('id', 'desc')
            ->first();

        return response()->json([
            'feedback' => $feedback,
        ]);
    }

    public function storeReservationFeedback(Request $request, $id)
    {
        $validated = $request->validate([
            'rating' => 'required|integer|min:1|max:5',
            'testimony_user' => 'required|string|min:2|max:2000',
        ]);

        $reservation = Reservation::find($id);
        if (!$reservation) {
            return response()->json(['message' => 'Reservasi tidak ditemukan'], 404);
        }

        if (strtolower(trim((string) $reservation->status)) !== 'completed') {
            return response()->json([
                'message' => 'Testimoni hanya dapat dikirim setelah reservasi selesai.'
            ], 422);
        }

        if ((string) $reservation->user_id !== (string) $request->user()->id) {
            return response()->json([
                'message' => 'Anda tidak berhak mengirim testimoni untuk reservasi ini.'
            ], 403);
        }

        $existing = DB::table('feedback')->where('reservation_id', $id)->first();
        if ($existing) {
            return response()->json([
                'message' => 'Testimoni untuk reservasi ini sudah pernah dikirim.',
                'feedback' => $existing,
            ], 409);
        }

        $now = now();
        $feedbackId = DB::table('feedback')->insertGetId([
            'reservation_id' => $id,
            'rating' => (int) $validated['rating'],
            'testimony_user' => trim($validated['testimony_user']),
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $created = DB::table('feedback')->where('id', $feedbackId)->first();

        return response()->json([
            'status' => 'success',
            'message' => 'Terima kasih! Testimoni Anda berhasil dikirim.',
            'feedback' => $created,
        ], 201);
    }

    // Testimoni publik untuk beranda (tanpa login). Hanya data yang aman ditampilkan.
    public function publicTestimonials(Request $request)
    {
        $limit = min((int) $request->get('limit', 6), 20);

        $rows = DB::table('feedback as f')
            ->join('reservations as r', 'f.reservation_id', '=', 'r.id')
            ->leftJoin('users as u', 'r.user_id', '=', 'u.id')
            ->where('f.rating', '>=', 4)
            ->orderBy('f.created_at', 'desc')
            ->limit($limit)
            ->select('f.rating', 'f.testimony_user', 'r.department', 'u.name as user_name')
            ->get()
            ->map(fn ($f) => [
                'rating' => $f->rating,
                'testimony_user' => $f->testimony_user,
                'reservations' => ['department' => $f->department],
                'users' => ['name' => $f->user_name],
            ]);

        return response()->json(['data' => $rows]);
    }

    public function deleteFeedback($id)
    {
        DB::table('feedback')->where('id', $id)->delete();
        return response()->json(['message' => 'Deleted']);
    }

    // ==========================================
    // 5. PERMISSIONS (HAK AKSES)
    // ==========================================
    public function getPermissions()
    {
        $rows = DB::table('role_permissions')
            ->orderBy('id', 'asc')
            ->get()
            ->map(function ($row) {
                $row->is_enabled = (bool) $row->is_enabled;
                return $row;
            });

        return response()->json($rows);
    }

    public function savePermissions(Request $request)
    {
        $permissions = $request->input('permissions', []);

        if (!is_array($permissions)) {
            return response()->json(['message' => 'Format data permissions tidak valid'], 422);
        }

        $now = now();

        foreach ($permissions as $p) {
            if (!is_array($p) || empty($p['role']) || empty($p['permission_key'])) {
                continue;
            }

            $roleKey = trim((string) $p['role']);
            $permKey = trim((string) $p['permission_key']);

            $rawEnabled = $p['is_enabled'] ?? false;
            if (is_string($rawEnabled)) {
                $parsed = filter_var($rawEnabled, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                $isEnabled = $parsed ?? (in_array(strtolower(trim($rawEnabled)), ['1', 'true', 'yes', 'on'], true));
            } else {
                $isEnabled = (bool) $rawEnabled;
            }

            $enabledInt = $isEnabled ? 1 : 0;

            $matches = DB::table('role_permissions')
                ->where('role', $roleKey)
                ->where('permission_key', $permKey)
                ->orderBy('id', 'asc')
                ->get();

            if ($matches->isNotEmpty()) {
                $keepId = $matches->last()->id;
                $duplicateIds = $matches->where('id', '!=', $keepId)->pluck('id')->all();

                if (!empty($duplicateIds)) {
                    DB::table('role_permissions')->whereIn('id', $duplicateIds)->delete();
                }

                DB::table('role_permissions')
                    ->where('id', $keepId)
                    ->update([
                        'is_enabled' => $enabledInt,
                        'updated_at' => $now,
                    ]);
            } else {
                DB::table('role_permissions')->insert([
                    'role' => $roleKey,
                    'permission_key' => $permKey,
                    'is_enabled' => $enabledInt,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }

        return response()->json(['status' => 'success', 'message' => 'Saved']);
    }

    // ==========================================
    // 6. MANAJEMEN TIM OPERATOR
    // ==========================================
    public function getTeamsAndSchedule(Request $request)
    {
        $weekStart = $request->query('week_start');

        $teamsRaw = DB::table('teams')->get();
        $membersRaw = DB::table('team_members')
            ->join('users', 'team_members.user_id', '=', 'users.id')
            ->select('team_members.team_id', 'users.id as user_id', 'users.name', 'users.email')
            ->get();

        $teams = $teamsRaw->map(function ($t) use ($membersRaw) {
            $t->members = $membersRaw->where('team_id', $t->id)->values();
            return $t;
        });

        $availableOperators = User::where('level_akses', 'operator')->select('id', 'name', 'email')->get();

        $currentSchedule = null;
        if ($weekStart) {
            $sched = DB::table('operator_schedules')->where('week_start', $weekStart)->first();
            if ($sched) {
                $currentSchedule = $teams->firstWhere('id', $sched->team_id);
            }
        }

        return response()->json([
            'teams' => $teams,
            'available_operators' => $availableOperators,
            'current_team_on_duty' => $currentSchedule,
        ]);
    }

    public function saveSchedule(Request $request)
    {
        DB::table('operator_schedules')->where('week_start', $request->week_start)->delete();
        DB::table('operator_schedules')->insert([
            'week_start' => $request->week_start,
            'team_id' => $request->team_id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        return response()->json(['message' => 'Schedule updated']);
    }

    public function createTeam(Request $request)
    {
        $id = DB::table('teams')->insertGetId([
            'name' => $request->name,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        return response()->json(['id' => $id]);
    }

    public function deleteTeam($id)
    {
        DB::table('teams')->where('id', $id)->delete();
        return response()->json(['message' => 'Team deleted']);
    }

    public function addTeamMember(Request $request, $teamId)
    {
        try {
            DB::table('team_members')->insert([
                'team_id' => $teamId,
                'user_id' => $request->user_id,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            return response()->json(['message' => 'Member added']);
        } catch (\Exception $e) {
            return response()->json(['message' => 'Already exists or error'], 400);
        }
    }

    public function removeTeamMember($teamId, $userId)
    {
        DB::table('team_members')->where('team_id', $teamId)->where('user_id', $userId)->delete();
        return response()->json(['message' => 'Member removed']);
    }
}