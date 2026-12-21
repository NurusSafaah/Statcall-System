<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\UserController;
use App\Http\Controllers\ServiceController;
use App\Http\Controllers\ReservationController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;

// Dipakai Laravel saat permintaan tanpa token. Tanpa rute ini, hasilnya error 500, bukan 401.
Route::get('/login', function () {
    return response()->json(['message' => 'Unauthenticated.'], 401);
})->name('login');
/*
|--------------------------------------------------------------------------
| RUTE PUBLIK (tanpa login)
|--------------------------------------------------------------------------
*/

// Autentikasi. throttle membatasi 10 percobaan per menit untuk mencegah tebak password.
Route::middleware('throttle:10,1')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/auth/google', [AuthController::class, 'googleAuth']);
});

// Katalog layanan (ditampilkan di beranda sebelum login)
Route::get('/services', [ServiceController::class, 'index']);
Route::get('/services/slug/{slug}', [ServiceController::class, 'showBySlug']);
Route::get('/services/{slug}', [ServiceController::class, 'showBySlug']);
Route::get('/testimonials', [AdminController::class, 'publicTestimonials']);

/*
|--------------------------------------------------------------------------
| RUTE PENGGUNA (wajib login)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:sanctum')->group(function () {

    Route::post('/logout', [AuthController::class, 'logout']);

    // Master Roles (untuk dropdown di frontend)
    Route::get('/roles', [UserController::class, 'getRoles']);

    // User & Profile
    Route::get('/users/{id}', [UserController::class, 'show']);
    Route::put('/users/{id}', [UserController::class, 'update']);

    // Reservasi (Masyarakat)
    Route::get('/reservations', [ReservationController::class, 'index']); // Ambil riwayat
    Route::post('/reservations', [ReservationController::class, 'store']); // Buat baru
    Route::get('/reservations/{id}', [AdminController::class, 'getReservationDetail']);
    Route::put('/reservations/{id}/cancel', [AdminController::class, 'cancelReservation']);
    Route::post('/reservations/{id}/cancel', [AdminController::class, 'cancelReservation']);
    Route::post('/reservations/{id}/messages', [AdminController::class, 'sendMessage']); // Chat pemilik reservasi
    Route::get('/reservations/{id}/feedback', [AdminController::class, 'getReservationFeedback']);
    Route::post('/reservations/{id}/feedback', [AdminController::class, 'storeReservationFeedback']);

    /*
    |--------------------------------------------------------------------------
    | RUTE ADMIN (wajib login sebagai staf: super_admin, admin_*, atau operator)
    |--------------------------------------------------------------------------
    | Membaca data cukup sebagai staf. Mengubah atau menghapus data wajib punya
    | hak akses (permission) yang sesuai di tabel role_permissions.
    */
    Route::prefix('admin')->middleware('staff')->group(function () {

        // -- Dashboard Statistik --
        Route::get('/dashboard-stats', [AdminController::class, 'dashboardStats']);

        // -- Manajemen Reservasi --
        Route::get('/reservations', [AdminController::class, 'getReservations']);
        Route::get('/reservations/{id}', [AdminController::class, 'getReservationDetail']);
        Route::get('/reservations/{id}/detail', [AdminController::class, 'getReservationDetail']);
        Route::put('/reservations/{id}/status', [AdminController::class, 'updateStatus'])
            ->middleware('permission:edit_reservations');
        Route::put('/reservations/{id}/schedule', [AdminController::class, 'updateSchedule'])
            ->middleware('permission:edit_reservations');
        Route::put('/reservations/{id}/cancel', [AdminController::class, 'cancelReservation'])
            ->middleware('permission:edit_reservations');
        Route::post('/reservations/{id}/cancel', [AdminController::class, 'cancelReservation'])
            ->middleware('permission:edit_reservations');
        Route::post('/reservations/{id}/assign', [AdminController::class, 'assignOperator'])
            ->middleware('permission:assign_operator');
        Route::put('/reservations/{id}/notulensi', [AdminController::class, 'updateNotulensi'])
            ->middleware('permission:create_notulensi,edit_notulensi');
        Route::post('/reservations/{id}/messages', [AdminController::class, 'sendMessage']);
        Route::delete('/reservations/{id}', [AdminController::class, 'deleteReservation']) // Dipakai di History & Notulensi juga
            ->middleware('permission:delete_history,delete_notulensi');

        // -- Manajemen Modul Lanjutan --
        Route::get('/history', [AdminController::class, 'getHistory']);
        Route::get('/notulensi', [AdminController::class, 'getNotulensi']);
        Route::get('/feedback', [AdminController::class, 'getFeedback']);
        Route::delete('/feedback/{id}', [AdminController::class, 'deleteFeedback'])
            ->middleware('permission:delete_testimoni');

        // -- Manajemen User & Role --
        Route::get('/users', [UserController::class, 'adminGetUsers'])
            ->middleware('permission:view_users');
        Route::put('/users/{id}/role', [UserController::class, 'adminUpdateRole'])
            ->middleware('permission:edit_users');
        Route::delete('/users/{id}', [UserController::class, 'adminDeleteUser'])
            ->middleware('permission:delete_users');

        // -- Permissions (Hak Akses) --
        // GET dipakai semua staf untuk menampilkan menu; menyimpan hanya untuk yang berhak
        Route::get('/roles/permissions', [AdminController::class, 'getPermissions']);
        Route::post('/roles/permissions', [AdminController::class, 'savePermissions'])
            ->middleware('permission:view_roles');

        // -- Manajemen Tim & Operator --
        Route::get('/teams-schedule', [AdminController::class, 'getTeamsAndSchedule']);
        Route::post('/operator-schedules', [AdminController::class, 'saveSchedule'])
            ->middleware('permission:edit_operator,create_operator');
        Route::post('/teams', [AdminController::class, 'createTeam'])
            ->middleware('permission:create_operator');
        Route::delete('/teams/{id}', [AdminController::class, 'deleteTeam'])
            ->middleware('permission:delete_operator');
        Route::post('/teams/{team_id}/members', [AdminController::class, 'addTeamMember'])
            ->middleware('permission:create_operator');
        Route::delete('/teams/{team_id}/members/{user_id}', [AdminController::class, 'removeTeamMember'])
            ->middleware('permission:delete_operator');

        // -- Manajemen Services --
        Route::post('/services', [ServiceController::class, 'store'])
            ->middleware('permission:create_services');
        Route::put('/services/{id}', [ServiceController::class, 'update'])
            ->middleware('permission:edit_services');
        Route::delete('/services/{id}', [ServiceController::class, 'destroy'])
            ->middleware('permission:delete_services');
    });
});