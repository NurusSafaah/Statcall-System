<?php

namespace App\Http\Controllers;

use App\Models\Service;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ServiceController extends Controller
{
    private function resolveImagePath(Request $request, ?string $currentImage = null): ?string
    {
        if ($request->hasFile('image_file')) {
            $path = $request->file('image_file')->store('services', 'public');
            return asset('storage/' . $path);
        }

        if ($request->filled('image')) {
            return trim((string) $request->input('image'));
        }

        if ($request->filled('logo_url')) {
            return trim((string) $request->input('logo_url'));
        }

        return $currentImage;
    }

    private function parseFormSchema(Request $request, array $default = []): array
    {
        $raw = $request->input('form_schema');

        if (is_string($raw) && trim($raw) !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $raw = $decoded;
            }
        }

        if (is_array($raw)) {
            $cleaned = array_values(array_unique(array_filter($raw, function ($item) {
                return is_string($item) && trim($item) !== '';
            })));
            return $cleaned;
        }

        return $default;
    }

    public function index(Request $request)
    {
        $query = Service::orderBy('id', 'asc');

        if ($request->filled('admin_slug')) {
            $query->where('slug', $request->admin_slug);
        }

        $services = $query->get()->map(function ($service) {
            $roleName = 'admin_' . $service->slug;
            $admins = User::where('level_akses', $roleName)
                ->select('id', 'name', 'email', 'phone', 'level_akses')
                ->get();
            $service->admins = $admins;
            $service->image = $service->image ?: $service->logo_url;
            $service->form_schema = is_array($service->form_schema) ? $service->form_schema : [];
            $service->admin_role_name = 'Admin ' . $service->name;
            $service->admin_role_slug = $roleName;
            return $service;
        });

        return response()->json($services);
    }

    public function showBySlug($slug)
    {
        $service = Service::where('slug', $slug)->first();
        if (!$service) {
            return response()->json(['message' => 'Service not found'], 404);
        }

        $service->image = $service->image ?: $service->logo_url;
        $service->form_schema = is_array($service->form_schema) ? $service->form_schema : [];

        return response()->json($service);
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'image' => 'nullable|string|max:1000',
            'image_file' => 'nullable|image|max:4096',
            'admin_role_name' => 'nullable|string|max:255',
            'admin_role_slug' => 'nullable|string|max:255',
        ]);

        return DB::transaction(function () use ($request) {
            $baseServiceSlug = Str::slug($request->name) ?: 'layanan';
            $serviceSlug = $baseServiceSlug;
            $counter = 1;
            while (Service::where('slug', $serviceSlug)->exists()) {
                $serviceSlug = $baseServiceSlug . '-' . $counter++;
            }

            $rawAdminSlug = trim((string) ($request->admin_role_slug ?: ('admin_' . $serviceSlug)));
            $cleanSlugPart = Str::slug(preg_replace('/^admin[_-]?/i', '', $rawAdminSlug)) ?: $serviceSlug;
            $adminRoleSlug = 'admin_' . $cleanSlugPart;
            $adminRoleName = trim((string) ($request->admin_role_name ?: ('Admin ' . $request->name)));

            $imagePath = $this->resolveImagePath($request);
            $formSchema = $this->parseFormSchema($request, ['department', 'material']);

            $service = Service::create([
                'name' => $request->name,
                'slug' => $serviceSlug,
                'image' => $imagePath,
                'logo_url' => $imagePath,
                'description' => $request->description,
                'features' => $request->features ?? [],
                'form_schema' => $formSchema,
            ]);

            DB::table('master_roles')->updateOrInsert(
                ['role_name' => $adminRoleSlug],
                [
                    'name' => $adminRoleSlug,
                    'display_name' => $adminRoleName,
                    'description' => 'Administrator khusus layanan ' . $service->name,
                    'updated_at' => now(),
                    'created_at' => now(),
                ]
            );

            $defaultPerms = [
                'view_dashboard',
                'view_reservations',
                'edit_reservations',
                'view_history',
                'view_notulensi',
                'create_notulensi',
                'edit_notulensi',
                'view_testimoni',
                'view_operator',
                'view_services',
            ];

            foreach ($defaultPerms as $permKey) {
                DB::table('role_permissions')->updateOrInsert(
                    ['role' => $adminRoleSlug, 'permission_key' => $permKey],
                    ['is_enabled' => true, 'updated_at' => now(), 'created_at' => now()]
                );
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Layanan dan role admin layanan berhasil dibuat',
                'service' => $service,
                'admin_role_name' => $adminRoleName,
                'admin_role_slug' => $adminRoleSlug,
            ], 201);
        });
    }

    public function update(Request $request, $id)
    {
        $service = Service::find($id);
        if (!$service) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $imagePath = $this->resolveImagePath($request, $service->image ?: $service->logo_url);
        $currentSchema = is_array($service->form_schema) ? $service->form_schema : [];
        $formSchema = $request->has('form_schema')
            ? $this->parseFormSchema($request, [])
            : $currentSchema;

        $service->update([
            'name' => $request->filled('name') ? $request->name : $service->name,
            'description' => $request->has('description') ? $request->description : $service->description,
            'image' => $imagePath,
            'logo_url' => $imagePath,
            'form_schema' => $formSchema,
        ]);

        if ($request->filled('admin_role_name') || $request->filled('admin_role_slug')) {
            $rawAdminSlug = trim((string) ($request->admin_role_slug ?: ('admin_' . $service->slug)));
            $cleanSlugPart = Str::slug(preg_replace('/^admin[_-]?/i', '', $rawAdminSlug)) ?: $service->slug;
            $adminRoleSlug = 'admin_' . $cleanSlugPart;
            $adminRoleName = trim((string) ($request->admin_role_name ?: ('Admin ' . $service->name)));

            DB::table('master_roles')->updateOrInsert(
                ['role_name' => $adminRoleSlug],
                [
                    'name' => $adminRoleSlug,
                    'display_name' => $adminRoleName,
                    'description' => 'Administrator khusus layanan ' . $service->name,
                    'updated_at' => now(),
                    'created_at' => now(),
                ]
            );
        }

        return response()->json([
            'status' => 'success',
            'service' => $service->fresh(),
        ]);
    }

    public function destroy($id)
    {
        $service = Service::find($id);
        if (!$service) return response()->json(['message' => 'Not found'], 404);

        $roleName = 'admin_' . $service->slug;
        User::where('level_akses', $roleName)->update([
            'service_id' => null,
            'level_akses' => 'user',
        ]);

        DB::table('master_roles')->where('role_name', $roleName)->delete();
        DB::table('role_permissions')->where('role', $roleName)->delete();

        $service->delete();
        return response()->json(['message' => 'Service deleted']);
    }
}