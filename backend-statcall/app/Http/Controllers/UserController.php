<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UserController extends Controller
{
    // Mengambil profil untuk halaman Profile User/Admin
    public function show($id)
    {
        $user = User::find($id);
        if (!$user) return response()->json(['message' => 'User not found'], 404);
        return response()->json($user);
    }

    // Update profil (Nama & WhatsApp)
    public function update(Request $request, $id)
    {
        $user = User::find($id);
        if (!$user) return response()->json(['message' => 'User not found'], 404);

        $user->update([
            'name' => $request->name,
            'phone' => $request->phone,
        ]);

        return response()->json(['message' => 'Profile updated successfully', 'user' => $user]);
    }

    // Ambil daftar Master Roles
    public function getRoles()
    {
        $roles = DB::table('master_roles')->get();
        return response()->json($roles);
    }

    // --- FITUR ADMIN UNTUK KELOLA PENGGUNA ---

    public function adminGetUsers(Request $request)
    {
        $query = User::query();

        // Pencarian text
        if ($request->has('search') && $request->search != '') {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        // Filter Role (level_akses)
        if ($request->has('role') && $request->role != 'all') {
            $query->where('level_akses', $request->role);
        }

        // Pengurutan
        $sortOrder = $request->get('sort_order', 'desc');
        $query->orderBy('created_at', $sortOrder);

        // Pagination
        $limit = $request->get('limit', 10);
        $users = $query->paginate($limit);

        // Format data sesuai ekspektasi React Frontend
        $formattedData = collect($users->items())->map(function ($u) {
            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
                'created_at' => $u->created_at,
                'level_akses' => $u->level_akses,
                // Mengubah 'level_akses' menjadi format yang diharapkan frontend (user_roles)
                'user_roles' => [['role' => $u->level_akses]]
            ];
        });

        return response()->json([
            'data' => $formattedData,
            'total' => $users->total(),
            'current_page' => $users->currentPage()
        ]);
    }

    public function adminUpdateRole(Request $request, $id)
    {
        $validated = $request->validate([
            'role' => 'required|string|max:100',
        ]);

        $user = User::find($id);
        if (!$user) return response()->json(['message' => 'User not found'], 404);

        $user->update(['level_akses' => $validated['role']]);
        $freshUser = $user->fresh();

        return response()->json([
            'message' => 'Role updated',
            'user' => $freshUser,
            'user_roles' => [['role' => $freshUser->level_akses]],
        ]);
    }

    public function adminDeleteUser($id)
    {
        $user = User::find($id);
        if (!$user) return response()->json(['message' => 'User not found'], 404);

        $user->delete();
        return response()->json(['message' => 'User deleted']);
    }
}