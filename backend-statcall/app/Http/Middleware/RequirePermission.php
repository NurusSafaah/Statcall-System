<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

// Memeriksa hak akses dari tabel role_permissions, sama seperti yang dipakai frontend.
// Pemakaian di rute: ->middleware('permission:edit_users')
// Beberapa kunci berarti "salah satu cukup": 'permission:delete_history,delete_notulensi'
class RequirePermission
{
    public function handle(Request $request, Closure $next, string ...$keys): Response
    {
        $rawRole = (string) ($request->user()?->level_akses ?? '');

        // super_admin selalu diizinkan
        if ($rawRole === 'super_admin') {
            return $next($request);
        }

        // Normalisasi nama role seperti di frontend (huruf kecil, spasi/strip jadi underscore)
        $role = preg_replace('/[\s-]+/', '_', strtolower(trim($rawRole)));

        $allowed = DB::table('role_permissions')
            ->whereIn('role', array_unique([$rawRole, $role]))
            ->whereIn('permission_key', $keys)
            ->where('is_enabled', true)
            ->exists();

        if (!$allowed) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda tidak memiliki hak akses untuk tindakan ini',
            ], 403);
        }

        return $next($request);
    }
}