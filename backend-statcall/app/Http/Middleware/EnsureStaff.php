<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

// Hanya staf (super_admin, admin_*, operator) yang boleh masuk ke rute /api/admin
class EnsureStaff
{
    public function handle(Request $request, Closure $next): Response
    {
        $role = (string) ($request->user()?->level_akses ?? '');

        $isStaff = $role === 'super_admin'
            || $role === 'operator'
            || str_starts_with($role, 'admin_');

        if (!$isStaff) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak',
            ], 403);
        }

        return $next($request);
    }
}