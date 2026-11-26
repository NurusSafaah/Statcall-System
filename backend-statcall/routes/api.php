<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\UserController;
use App\Http\Controllers\ServiceController;
use App\Http\Controllers\ReservationController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;

/*
|--------------------------------------------------------------------------
| PUBLIC & USER ROUTES (Frontend Utama)
|--------------------------------------------------------------------------
*/

// URL untuk Autentikasi (Manual & Google)
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::post('/auth/google', [AuthController::class, 'googleAuth']);

// 1. Master Roles (Untuk dropdown di frontend)
Route::get('/roles', [UserController::class, 'getRoles']);

// 2. Layanan / Services
Route::get('/services', [ServiceController::class, 'index']);
Route::get('/services/slug/{slug}', [ServiceController::class, 'showBySlug']);
Route::get('/services/{slug}', [ServiceController::class, 'showBySlug']);

// 3. User & Profile
Route::get('/users/{id}', [UserController::class, 'show']);
Route::put('/users/{id}', [UserController::class, 'update']);

// 4. Reservasi (Masyarakat)
Route::get('/reservations', [ReservationController::class, 'index']); // Ambil riwayat
Route::post('/reservations', [ReservationController::class, 'store']); // Buat baru
Route::get('/reservations/{id}', [AdminController::class, 'getReservationDetail']);
Route::put('/reservations/{id}/cancel', [AdminController::class, 'cancelReservation']);
Route::post('/reservations/{id}/cancel', [AdminController::class, 'cancelReservation']);
Route::get('/reservations/{id}/feedback', [AdminController::class, 'getReservationFeedback']);
Route::post('/reservations/{id}/feedback', [AdminController::class, 'storeReservationFeedback']);


/*
|--------------------------------------------------------------------------
| ADMIN ROUTES (Panel Admin BPS)
|--------------------------------------------------------------------------
*/
Route::prefix('admin')->group(function () {

    // -- Dashboard Statistik --
    Route::get('/dashboard-stats', [AdminController::class, 'dashboardStats']);

    // -- Manajemen Reservasi --
    Route::get('/reservations', [AdminController::class, 'getReservations']);
    Route::get('/reservations/{id}', [AdminController::class, 'getReservationDetail']);
    Route::get('/reservations/{id}/detail', [AdminController::class, 'getReservationDetail']);
    Route::put('/reservations/{id}/status', [AdminController::class, 'updateStatus']);
    Route::put('/reservations/{id}/schedule', [AdminController::class, 'updateSchedule']);
    Route::put('/reservations/{id}/cancel', [AdminController::class, 'cancelReservation']);
    Route::post('/reservations/{id}/cancel', [AdminController::class, 'cancelReservation']);
    Route::post('/reservations/{id}/assign', [AdminController::class, 'assignOperator']);
    Route::put('/reservations/{id}/notulensi', [AdminController::class, 'updateNotulensi']);
    Route::post('/reservations/{id}/messages', [AdminController::class, 'sendMessage']);
    Route::delete('/reservations/{id}', [AdminController::class, 'deleteReservation']); // Dipakai di History & Notulensi juga

    // -- Manajemen Modul Lanjutan --
    Route::get('/history', [AdminController::class, 'getHistory']);
    Route::get('/notulensi', [AdminController::class, 'getNotulensi']);
    Route::get('/feedback', [AdminController::class, 'getFeedback']);
    Route::delete('/feedback/{id}', [AdminController::class, 'deleteFeedback']);

    // -- Manajemen User & Role --
    Route::get('/users', [UserController::class, 'adminGetUsers']);
    Route::put('/users/{id}/role', [UserController::class, 'adminUpdateRole']);
    Route::delete('/users/{id}', [UserController::class, 'adminDeleteUser']);

    // -- Permissions (Hak Akses) --
    Route::get('/roles/permissions', [AdminController::class, 'getPermissions']);
    Route::post('/roles/permissions', [AdminController::class, 'savePermissions']);

    // -- Manajemen Tim & Operator --
    Route::get('/teams-schedule', [AdminController::class, 'getTeamsAndSchedule']);
    Route::post('/operator-schedules', [AdminController::class, 'saveSchedule']);
    Route::post('/teams', [AdminController::class, 'createTeam']);
    Route::delete('/teams/{id}', [AdminController::class, 'deleteTeam']);
    Route::post('/teams/{team_id}/members', [AdminController::class, 'addTeamMember']);
    Route::delete('/teams/{team_id}/members/{user_id}', [AdminController::class, 'removeTeamMember']);

    // -- Manajemen Services --
    Route::post('/services', [ServiceController::class, 'store']);
    Route::put('/services/{id}', [ServiceController::class, 'update']);
    Route::delete('/services/{id}', [ServiceController::class, 'destroy']);
});