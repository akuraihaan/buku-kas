<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Transaction extends Model
{
    protected $guarded = []; // Mengizinkan semua kolom diisi melalui API
}