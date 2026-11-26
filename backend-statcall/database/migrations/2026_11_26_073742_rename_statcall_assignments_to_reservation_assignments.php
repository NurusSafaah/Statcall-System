<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('statcall_assignments') && !Schema::hasTable('reservation_assignments')) {
            Schema::rename('statcall_assignments', 'reservation_assignments');
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('reservation_assignments') && !Schema::hasTable('statcall_assignments')) {
            Schema::rename('reservation_assignments', 'statcall_assignments');
        }
    }
};