<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Reservation extends Model
{
    protected $fillable = [
        'user_id',
        'service_id',
        'status',
        'department',
        'purpose',
        'material',
        'attachment_url',
        'reservation_date',
        'metode',
        'location',
        'number_of_participants',
        'operator_id',
        'dynamic_responses',
        'cancel_reason',
        'cancel_proof',
        'cancelled_by',
        'notulensi_text',
        'notulensi_file'
    ];

    // Beritahu Laravel format data khusus
    protected $casts = [
        'dynamic_responses' => 'array',
        'reservation_date' => 'datetime',
    ];

    // Relasi ke User (Pemesan)
    public function user()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    // Relasi ke Layanan
    public function service()
    {
        return $this->belongsTo(Service::class, 'service_id');
    }

    // Relasi ke Operator (Petugas BPS)
    public function operator()
    {
        return $this->belongsTo(User::class, 'operator_id');
    }

    // Relasi ke Chat/Messages
    public function messages()
    {
        return $this->hasMany(Message::class);
    }
}