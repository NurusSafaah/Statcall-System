<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
{
    Schema::create('reservations', function (Blueprint $table) {
        $table->id();
        $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
        $table->foreignId('service_id')->constrained('services')->onDelete('cascade');
        $table->string('status')->default('pending'); // pending, process, on_going, completed, cancelled
        $table->string('department')->nullable();
        $table->string('purpose')->nullable();
        $table->text('material')->nullable();
        $table->text('attachment_url')->nullable();
        $table->dateTime('reservation_date')->nullable();
        $table->string('metode')->default('online'); // online, offline
        $table->string('location')->nullable();
        $table->integer('number_of_participants')->default(1);
        $table->unsignedBigInteger('operator_id')->nullable();
        $table->json('dynamic_responses')->nullable();
        
        // Kolom Pembatalan
        $table->text('cancel_reason')->nullable();
        $table->string('cancel_proof')->nullable();
        $table->unsignedBigInteger('cancelled_by')->nullable();

        // Kolom Notulensi
        $table->text('notulensi_text')->nullable();
        $table->string('notulensi_file')->nullable();

        $table->timestamps();
    });
}

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('reservations');
    }
};
