<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'google_id',
        'phone',
        'level_akses',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    // Relasi: User bisa membuat banyak reservasi
    public function reservations()
    {
        return $this->hasMany(Reservation::class, 'user_id');
    }

    // Relasi: Jika user adalah Operator, dia bisa menangani banyak reservasi
    public function operated_reservations()
    {
        return $this->hasMany(Reservation::class, 'operator_id');
    }

    // Staf = super_admin, admin layanan (admin_*), atau operator
    public function isStaff(): bool
    {
        $role = (string) $this->level_akses;
        return $role === 'super_admin'
            || $role === 'operator'
            || str_starts_with($role, 'admin_');
    }
}