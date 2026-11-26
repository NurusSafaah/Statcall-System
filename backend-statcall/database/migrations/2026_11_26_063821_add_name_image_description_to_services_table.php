<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            if (!Schema::hasColumn('services', 'name')) {
                $table->string('name')->after('id');
            }
            if (!Schema::hasColumn('services', 'slug')) {
                $table->string('slug')->nullable()->after('name');
            }
            if (!Schema::hasColumn('services', 'image')) {
                $table->string('image')->nullable()->after('slug');
            }
            if (!Schema::hasColumn('services', 'logo_url')) {
                $table->string('logo_url')->nullable()->after('image');
            }
            if (!Schema::hasColumn('services', 'description')) {
                $table->text('description')->nullable()->after('logo_url');
            }
            if (!Schema::hasColumn('services', 'features')) {
                $table->json('features')->nullable()->after('description');
            }
            if (!Schema::hasColumn('services', 'form_schema')) {
                $table->json('form_schema')->nullable()->after('features');
            }
        });
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            foreach (['name', 'slug', 'image', 'logo_url', 'description', 'features', 'form_schema'] as $col) {
                if (Schema::hasColumn('services', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};