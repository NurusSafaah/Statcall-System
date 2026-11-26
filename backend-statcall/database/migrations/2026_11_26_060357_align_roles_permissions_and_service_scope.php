<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('master_roles', function (Blueprint $table) {
            if (!Schema::hasColumn('master_roles', 'role_name')) {
                $table->string('role_name')->unique()->after('id');
            }
            if (!Schema::hasColumn('master_roles', 'display_name')) {
                $table->string('display_name')->nullable()->after('role_name');
            }
            if (!Schema::hasColumn('master_roles', 'description')) {
                $table->text('description')->nullable()->after('display_name');
            }
        });

        Schema::table('role_permissions', function (Blueprint $table) {
            if (!Schema::hasColumn('role_permissions', 'role')) {
                $table->string('role')->index()->after('id');
            }
            if (!Schema::hasColumn('role_permissions', 'permission_key')) {
                $table->string('permission_key')->after('role');
            }
            if (!Schema::hasColumn('role_permissions', 'is_enabled')) {
                $table->boolean('is_enabled')->default(true)->after('permission_key');
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'service_id')) {
                $table->unsignedBigInteger('service_id')->nullable()->after('level_akses');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'service_id')) {
                $table->dropColumn('service_id');
            }
        });
    }
};