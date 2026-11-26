<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
{
    Schema::create('teams', function (Blueprint $table) {
        $table->id();
        $table->string('name');
        $table->timestamps();
    });

    Schema::create('team_members', function (Blueprint $table) {
        $table->id();
        $table->foreignId('team_id')->constrained('teams')->onDelete('cascade');
        $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
        $table->timestamps();
    });

    Schema::create('operator_schedules', function (Blueprint $table) {
        $table->id();
        $table->date('week_start');
        $table->foreignId('team_id')->constrained('teams')->onDelete('cascade');
        $table->timestamps();
    });

    Schema::create('statcall_assignments', function (Blueprint $table) {
        $table->id();
        $table->foreignId('reservation_id')->constrained('reservations')->onDelete('cascade');
        $table->foreignId('user_id')->constrained('users')->onDelete('cascade'); // Pemesan
        $table->unsignedBigInteger('admin_id')->nullable(); // Operator/Admin yang ditugaskan
        $table->string('link_meeting')->nullable();
        $table->dateTime('schedule_fix')->nullable();
        $table->string('status')->nullable();
        $table->timestamps();
    });
}
    public function down(): void
    {
        Schema::dropIfExists('teams_and_schedules');
    }
};
