<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    // Nama token Sanctum yang dibuat tiap kali pengguna masuk
    private const TOKEN_NAME = 'statcall-web';

    // Membuat token baru dan mengembalikan respons sukses yang seragam
    private function respondWithToken(User $user, ?string $message = null)
    {
        $token = $user->createToken(self::TOKEN_NAME)->plainTextToken;

        return response()->json([
            'status' => 'success',
            'message' => $message,
            'user' => $user,
            'token' => $token,
        ]);
    }

    // Mendaftarkan Pengguna Baru (Manual)
    public function register(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255|unique:users,email',
            'phone' => 'required|string|max:20',
            'password' => 'required|string|min:8',
        ]);

        // level_akses SELALU 'user' dan tidak diambil dari input,
        // supaya pendaftar tidak bisa menjadikan dirinya admin.
        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'phone' => $request->phone,
            'password' => Hash::make($request->password),
            'level_akses' => 'user',
        ]);

        return $this->respondWithToken($user, 'User created successfully');
    }

    // Login Pengguna (Manual)
    public function login(Request $request)
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        $user = User::where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Email atau password salah',
            ], 401);
        }

        return $this->respondWithToken($user);
    }

    // Login & Daftar Otomatis via Google
    public function googleAuth(Request $request)
    {
        $request->validate([
            'credential' => 'required|string',
        ]);

        $googleResponse = Http::get('https://oauth2.googleapis.com/tokeninfo', [
            'id_token' => $request->credential,
        ]);

        if (!$googleResponse->ok()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Token Google tidak valid',
            ], 401);
        }

        $googleUser = $googleResponse->json();
        $expectedClientId = '245360927134-fbncqc9mr736r2k91s85upd85md5mvag.apps.googleusercontent.com';

        if (($googleUser['aud'] ?? null) !== $expectedClientId) {
            return response()->json([
                'status' => 'error',
                'message' => 'Client ID Google tidak sesuai',
            ], 401);
        }

        // Email dari Google harus sudah terverifikasi. Tanpa pengecekan ini,
        // akun yang sudah ada (termasuk admin) bisa diambil alih lewat email yang sama.
        $emailVerified = filter_var($googleUser['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if (!$emailVerified) {
            return response()->json([
                'status' => 'error',
                'message' => 'Email Google belum terverifikasi',
            ], 401);
        }

        $email = $googleUser['email'] ?? null;
        $googleId = $googleUser['sub'] ?? null;
        $name = $googleUser['name'] ?? ($email ? explode('@', $email)[0] : 'Pengguna Google');

        if (!$email || !$googleId) {
            return response()->json([
                'status' => 'error',
                'message' => 'Data akun Google tidak lengkap',
            ], 422);
        }

        $user = User::where('email', $email)
            ->orWhere('google_id', $googleId)
            ->first();

        if (!$user) {
            $user = User::create([
                'name' => $name,
                'email' => $email,
                'google_id' => $googleId,
                'phone' => null,
                'password' => Hash::make(Str::random(24)),
                'level_akses' => 'user',
            ]);
        } elseif (!$user->google_id) {
            $user->update(['google_id' => $googleId]);
        }

        return $this->respondWithToken($user);
    }

    // Logout: mencabut token yang sedang dipakai
    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Berhasil keluar',
        ]);
    }
}