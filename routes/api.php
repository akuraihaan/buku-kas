<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Hash;
use App\Models\User;
use App\Models\Transaction;

// 1. RUTE PUBLIK
Route::post('/register', function (Request $request) {
    $request->validate(['name' => 'required', 'email' => 'required|email|unique:users', 'password' => 'required|min:6']);
    User::create([
        'name' => $request->name, 
        'email' => $request->email, 
        'password' => Hash::make($request->password)
    ]);
    // Perubahan: Hanya mengembalikan pesan sukses, tidak ada token login.
    return response()->json(['message' => 'Pendaftaran berhasil. Silakan login.']);
});

Route::post('/login', function (Request $request) {
    $request->validate(['email' => 'required|email', 'password' => 'required']);
    $user = User::where('email', $request->email)->first();
    
    if (!$user || !Hash::check($request->password, $user->password)) {
        return response()->json(['message' => 'Email atau password salah'], 401);
    }
    
    $token = $user->createToken('auth_token')->plainTextToken;
    return response()->json(['token' => $token, 'user' => $user]);
});

// 2. RUTE TERLINDUNGI
Route::middleware('auth:sanctum')->group(function () {
    
    // --- Fitur Transaksi ---
    Route::get('/transactions', function (Request $request) {
        return response()->json($request->user()->transactions()->orderBy('created_at', 'desc')->get());
    });
    Route::post('/transactions', function (Request $request) {
        $data = $request->all();
        $data['user_id'] = $request->user()->id;
        $transaction = Transaction::create($data);
        return response()->json(['data' => $transaction]);
    });
    Route::delete('/transactions/{id}', function (Request $request, $id) {
        $transaction = Transaction::where('id', $id)->where('user_id', $request->user()->id)->first();
        if ($transaction) { $transaction->delete(); return response()->json(['message' => 'Terhapus']); }
        return response()->json(['message' => 'Tidak ditemukan'], 404);
    });

    // --- Fitur Pengaturan Akun ---
    Route::put('/user/profile', function (Request $request) {
        $request->validate(['name' => 'required|string', 'email' => 'required|email|unique:users,email,' . $request->user()->id]);
        $user = clone $request->user();
        $user->name = $request->name;
        $user->email = $request->email;
        $user->save();
        return response()->json(['message' => 'Profil diperbarui', 'user' => $user]);
    });

    Route::put('/user/password', function (Request $request) {
        $request->validate(['current_password' => 'required', 'new_password' => 'required|min:6']);
        $user = clone $request->user();
        if (!Hash::check($request->current_password, $user->password)) {
            return response()->json(['message' => 'Kata sandi saat ini salah'], 400);
        }
        $user->password = Hash::make($request->new_password);
        $user->save();
        return response()->json(['message' => 'Kata sandi berhasil diubah']);
    });

    Route::post('/logout', function (Request $request) {
        $request->user()->currentAccessToken()->delete();
        return response()->json(['message' => 'Berhasil logout']);
    });
});