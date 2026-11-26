<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Service extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'image',
        'logo_url',
        'description',
        'features',
        'form_schema',
    ];

    protected $casts = [
        'features' => 'array',
        'form_schema' => 'array',
    ];

    public function reservations()
    {
        return $this->hasMany(Reservation::class);
    }
}