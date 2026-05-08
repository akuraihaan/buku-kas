import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView, Platform, SafeAreaView, Alert, ActivityIndicator, ScrollView, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ⚠️ GANTI IP DI BAWAH INI
const API_BASE = 'http://192.168.100.209:8000/api'; 

export default function App() {
  // --- STATE OTENTIKASI & PROFIL ---
  const [userToken, setUserToken] = useState(null);
  const [userProfile, setUserProfile] = useState({ name: '', email: '' });
  const [authMode, setAuthMode] = useState('login'); 
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authLoading, setAuthLoading] = useState(false);

  // --- STATE PENGATURAN (MODAL) ---
  const [isEditProfile, setIsEditProfile] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', email: '' });
  const [isChangePwd, setIsChangePwd] = useState(false);
  const [pwdForm, setPwdForm] = useState({ current: '', new: '' });

  // --- STATE APLIKASI UTAMA ---
  const [activeTab, setActiveTab] = useState('home'); 
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([]);
  const chatListRef = useRef(null);

  useEffect(() => { checkSession(); }, []);

  const checkSession = async () => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      const name = await AsyncStorage.getItem('userName');
      const email = await AsyncStorage.getItem('userEmail');
      if (token) {
        setUserToken(token);
        setUserProfile({ name: name || '', email: email || '' });
        fetchData(token, name);
      }
    } catch (e) { }
  };

  // --- LOGIKA AUTENTIKASI ---
  const handleAuth = async () => {
    if (!authForm.email || !authForm.password || (authMode === 'register' && !authForm.name)) {
      Alert.alert('Perhatian', 'Harap isi semua kolom dengan benar.'); return;
    }
    setAuthLoading(true);
    const endpoint = authMode === 'login' ? '/login' : '/register';

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(authForm)
      });
      const data = await response.json();
      
      if (response.ok) {
        if (authMode === 'register') {
          Alert.alert('Pendaftaran Berhasil', 'Akun Anda telah dibuat. Silakan masuk dengan email dan kata sandi tersebut.');
          setAuthMode('login'); // Pindah ke layar login
          setAuthForm({ ...authForm, password: '' }); // Kosongkan password untuk keamanan
        } else {
          await AsyncStorage.setItem('userToken', data.token);
          await AsyncStorage.setItem('userName', data.user.name);
          await AsyncStorage.setItem('userEmail', data.user.email);
          setUserToken(data.token);
          setUserProfile({ name: data.user.name, email: data.user.email });
          fetchData(data.token, data.user.name);
        }
      } else {
        Alert.alert('Gagal', data.message || 'Email atau kata sandi tidak valid.');
      }
    } catch (error) {
      Alert.alert('Koneksi Error', 'Gagal menyambung ke server.');
    } finally { setAuthLoading(false); }
  };

  // --- LOGIKA PENGATURAN AKUN ---
  const handleUpdateProfile = async () => {
    if (!editForm.name || !editForm.email) return Alert.alert('Error', 'Kolom tidak boleh kosong');
    try {
      const res = await fetch(`${API_BASE}/user/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': `Bearer ${userToken}` },
        body: JSON.stringify(editForm)
      });
      if (res.ok) {
        const data = await res.json();
        setUserProfile({ name: data.user.name, email: data.user.email });
        await AsyncStorage.setItem('userName', data.user.name);
        await AsyncStorage.setItem('userEmail', data.user.email);
        setIsEditProfile(false);
        Alert.alert('Sukses', 'Profil berhasil diperbarui!');
      } else {
        Alert.alert('Gagal', 'Email mungkin sudah digunakan.');
      }
    } catch (e) { Alert.alert('Error', 'Gagal menyambung ke server.'); }
  };

  const handleChangePassword = async () => {
    if (!pwdForm.current || !pwdForm.new) return Alert.alert('Error', 'Isi semua kolom sandi.');
    try {
      const res = await fetch(`${API_BASE}/user/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': `Bearer ${userToken}` },
        body: JSON.stringify({ current_password: pwdForm.current, new_password: pwdForm.new })
      });
      const data = await res.json();
      if (res.ok) {
        setIsChangePwd(false);
        setPwdForm({ current: '', new: '' });
        Alert.alert('Sukses', 'Kata sandi berhasil diubah!');
      } else {
        Alert.alert('Gagal', data.message || 'Kata sandi saat ini salah.');
      }
    } catch (e) { Alert.alert('Error', 'Gagal menyambung ke server.'); }
  };

  const handleLogout = async () => {
    Alert.alert('Keluar', 'Yakin ingin keluar dari akun?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: async () => {
          try { await fetch(`${API_BASE}/logout`, { method: 'POST', headers: { 'Authorization': `Bearer ${userToken}` }}); } catch (e) {} 
          await AsyncStorage.clear();
          setUserToken(null);
          setTransactions([]);
          setAuthForm({ name: '', email: '', password: '' });
          setActiveTab('home');
        }
      }
    ]);
  };

  // --- LOGIKA TRANSAKSI & AI ---
  const fetchData = async (token, userName) => {
    setIsLoading(true);
    try {
      const response = await fetch(`${API_BASE}/transactions`, { headers: { 'Authorization': `Bearer ${token}`, 'Accept': 'application/json' } });
      const data = await response.json();
      setTransactions(data);
      setMessages([{ id: '1', text: `Halo ${userName || ''}! Ada pengeluaran apa hari ini?`, sender: 'ai' }]);
    } catch (error) { } finally { setIsLoading(false); }
  };

  const handleSendChat = () => {
    if (chatInput.trim() === '') return;
    const userMessage = { id: Date.now().toString(), text: chatInput, sender: 'user' };
    setMessages((prev) => [...prev, userMessage]);
    const textToProcess = chatInput;
    setChatInput('');
    setTimeout(() => chatListRef.current?.scrollToEnd({ animated: true }), 100);

    setTimeout(async () => {
      let aiResponse = '';
      const nominalMatch = textToProcess.match(/\d+/g);
      
      if (nominalMatch) {
        const amount = parseInt(nominalMatch.join(''), 10);
        const rawDesc = textToProcess.replace(/\d+/g, '').trim() || 'Pengeluaran';
        const payload = {
          desc: rawDesc, amount: amount,
          date_string: new Date().toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }),
          category_name: rawDesc.toLowerCase().includes('makan') ? 'Makanan' : 'Lainnya', 
          category_icon: rawDesc.toLowerCase().includes('makan') ? 'fast-food' : 'wallet', 
          category_color: rawDesc.toLowerCase().includes('makan') ? '#F59E0B' : '#10B981', 
          category_bg: rawDesc.toLowerCase().includes('makan') ? '#FEF3C7' : '#D1FAE5'
        };

        try {
          const response = await fetch(`${API_BASE}/transactions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Authorization': `Bearer ${userToken}` },
            body: JSON.stringify(payload),
          });
          const result = await response.json();
          setTransactions((prev) => [result.data, ...prev]);
          aiResponse = `Sip! Rp${amount} berhasil dicatat. ✅`;
        } catch (error) { aiResponse = 'Gagal menyimpan ke server.'; }
      } else { aiResponse = 'Sebutkan harganya juga ya.'; }

      setMessages((prev) => [...prev, { id: (Date.now() + 1).toString(), text: aiResponse, sender: 'ai' }]);
      setTimeout(() => chatListRef.current?.scrollToEnd({ animated: true }), 100);
    }, 800);
  };

  const formatRupiah = (angka) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(angka);
  const totalPengeluaran = transactions.reduce((sum, trx) => sum + Number(trx.amount), 0);

  // ============================================================================
  // UI: LAYAR AUTENTIKASI MAKSIMAL
  // ============================================================================
  if (!userToken) {
    return (
      <SafeAreaView style={styles.authContainer}>
        <KeyboardAvoidingView style={styles.authInner} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.authCard}>
            <View style={styles.authHeader}>
              <View style={styles.logoBox}><Ionicons name="finger-print-outline" size={42} color="#FFFFFF" /></View>
              <Text style={styles.authTitle}>{authMode === 'login' ? 'Selamat Datang' : 'Buat Akun Baru'}</Text>
              <Text style={styles.authSubtitle}>{authMode === 'login' ? 'Silakan masuk untuk melanjutkan' : 'Daftarkan diri Anda sekarang juga'}</Text>
            </View>

            {authMode === 'register' && (
              <View style={styles.inputWrapper}>
                <Text style={styles.inputLabel}>Nama Lengkap</Text>
                <View style={styles.inputGroup}>
                  <Ionicons name="person-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
                  <TextInput style={styles.authInput} placeholder="Cth: Budi Santoso" placeholderTextColor="#CBD5E1" value={authForm.name} onChangeText={(txt) => setAuthForm({...authForm, name: txt})} />
                </View>
              </View>
            )}

            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>Alamat Email</Text>
              <View style={styles.inputGroup}>
                <Ionicons name="mail-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
                <TextInput style={styles.authInput} placeholder="user@email.com" placeholderTextColor="#CBD5E1" keyboardType="email-address" autoCapitalize="none" value={authForm.email} onChangeText={(txt) => setAuthForm({...authForm, email: txt})} />
              </View>
            </View>

            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>Kata Sandi</Text>
              <View style={styles.inputGroup}>
                <Ionicons name="lock-closed-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
                <TextInput style={styles.authInput} placeholder="Minimal 6 karakter" placeholderTextColor="#CBD5E1" secureTextEntry value={authForm.password} onChangeText={(txt) => setAuthForm({...authForm, password: txt})} />
              </View>
            </View>

            <TouchableOpacity style={styles.primaryBtn} onPress={handleAuth} disabled={authLoading}>
              {authLoading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.primaryBtnText}>{authMode === 'login' ? 'Masuk Sekarang' : 'Daftar Akun'}</Text>}
            </TouchableOpacity>

            <View style={styles.dividerBox}>
              <View style={styles.dividerLine} /><Text style={styles.dividerText}>ATAU</Text><View style={styles.dividerLine} />
            </View>

            <TouchableOpacity style={styles.switchAuthBtn} onPress={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthForm({name: '', email: '', password: ''}); }}>
              <Text style={styles.switchAuthText}>
                {authMode === 'login' ? 'Belum punya akun? ' : 'Sudah punya akun? '}
                <Text style={{fontWeight: '800', color: '#0F172A'}}>{authMode === 'login' ? 'Daftar di sini' : 'Masuk di sini'}</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ============================================================================
  // UI: APLIKASI UTAMA (BERANDA, CHAT, PENGATURAN)
  // ============================================================================
  return (
    <SafeAreaView style={styles.mainContainer}>
      {/* MODAL EDIT PROFIL */}
      <Modal visible={isEditProfile} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Edit Profil</Text>
            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>Nama Baru</Text>
              <TextInput style={styles.modalInput} value={editForm.name} onChangeText={(txt) => setEditForm({...editForm, name: txt})} />
            </View>
            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>Email Baru</Text>
              <TextInput style={styles.modalInput} value={editForm.email} autoCapitalize="none" keyboardType="email-address" onChangeText={(txt) => setEditForm({...editForm, email: txt})} />
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setIsEditProfile(false)}><Text style={styles.modalBtnCancelText}>Batal</Text></TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnSave} onPress={handleUpdateProfile}><Text style={styles.modalBtnSaveText}>Simpan</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL UBAH SANDI */}
      <Modal visible={isChangePwd} animationType="fade" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Keamanan Sandi</Text>
            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>Kata Sandi Saat Ini</Text>
              <TextInput style={styles.modalInput} secureTextEntry placeholder="Masukkan sandi lama" placeholderTextColor="#9CA3AF" value={pwdForm.current} onChangeText={(txt) => setPwdForm({...pwdForm, current: txt})} />
            </View>
            <View style={styles.inputWrapper}>
              <Text style={styles.inputLabel}>Kata Sandi Baru</Text>
              <TextInput style={styles.modalInput} secureTextEntry placeholder="Minimal 6 karakter" placeholderTextColor="#9CA3AF" value={pwdForm.new} onChangeText={(txt) => setPwdForm({...pwdForm, new: txt})} />
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setIsChangePwd(false)}><Text style={styles.modalBtnCancelText}>Batal</Text></TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnSave} onPress={handleChangePassword}><Text style={styles.modalBtnSaveText}>Perbarui</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* HEADER DINAMIS */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>{activeTab === 'home' ? 'Ringkasan' : activeTab === 'chat' ? 'Asisten AI' : 'Pengaturan'}</Text>
          {activeTab !== 'settings' && <Text style={styles.headerSubtitle}>Akun: {userProfile.name}</Text>}
        </View>
      </View>

      <View style={styles.contentArea}>
        {/* --- TAB BERANDA --- */}
        {activeTab === 'home' && (
          <View style={{ flex: 1 }}>
            <View style={styles.dashboardCard}>
              <Text style={styles.dashboardLabel}>Total Pengeluaran</Text>
              <Text style={styles.dashboardTotal}>{formatRupiah(totalPengeluaran)}</Text>
              <View style={styles.cardCircle} />
            </View>
            <View style={styles.sectionTitleRow}>
              <Text style={styles.sectionTitle}>Riwayat Terakhir</Text>
            </View>
            {isLoading ? <ActivityIndicator size="large" color="#3B82F6" style={{marginTop: 40}} /> : (
              <FlatList
                data={transactions}
                keyExtractor={(item) => item.id.toString()}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 20 }}
                renderItem={({ item }) => (
                  <View style={styles.trxCard}>
                    <View style={styles.trxLeft}>
                      <View style={[styles.trxIcon, { backgroundColor: item.category_bg }]}><Ionicons name={item.category_icon} size={22} color={item.category_color} /></View>
                      <View><Text style={styles.trxDesc}>{item.desc}</Text><Text style={styles.trxDate}>{item.category_name} • {item.date_string}</Text></View>
                    </View>
                    <Text style={styles.trxAmount}>-{formatRupiah(item.amount)}</Text>
                  </View>
                )}
              />
            )}
          </View>
        )}

        {/* --- TAB CHAT AI --- */}
        {activeTab === 'chat' && (
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <FlatList ref={chatListRef} data={messages} keyExtractor={(item) => item.id} contentContainerStyle={styles.chatList}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <View style={[styles.msgRow, item.sender === 'user' ? styles.msgUserRow : styles.msgAiRow]}>
                  <View style={[styles.bubble, item.sender === 'user' ? styles.bubbleUser : styles.bubbleAi]}>
                    <Text style={item.sender === 'user' ? styles.txtUser : styles.txtAi}>{item.text}</Text>
                  </View>
                </View>
              )}
            />
            <View style={styles.inputBox}>
              <TextInput style={styles.textInput} placeholder="Cth: Beli bensin 20000" placeholderTextColor="#9CA3AF" value={chatInput} onChangeText={setChatInput} onSubmitEditing={handleSendChat} />
              <TouchableOpacity style={styles.sendBtn} onPress={handleSendChat}><Ionicons name="paper-plane" size={20} color="#FFFFFF" style={{ marginLeft: 3 }} /></TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        )}

        {/* --- TAB PENGATURAN (BERFUNGSI PENUH) --- */}
        {activeTab === 'settings' && (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.profileSection}>
              <View style={styles.avatarLarge}><Ionicons name="person" size={40} color="#FFFFFF" /></View>
              <Text style={styles.profileName}>{userProfile.name}</Text>
              <Text style={styles.profileEmail}>{userProfile.email}</Text>
            </View>

            <View style={styles.settingsMenu}>
              <Text style={styles.menuLabel}>Preferensi Akun</Text>
              <TouchableOpacity style={styles.menuItem} onPress={() => { setEditForm({name: userProfile.name, email: userProfile.email}); setIsEditProfile(true); }}>
                <View style={styles.menuItemLeft}>
                  <View style={[styles.menuIcon, {backgroundColor: '#DBEAFE'}]}><Ionicons name="person-outline" size={20} color="#3B82F6" /></View>
                  <Text style={styles.menuText}>Edit Profil</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.menuItem} onPress={() => setIsChangePwd(true)}>
                <View style={styles.menuItemLeft}>
                  <View style={[styles.menuIcon, {backgroundColor: '#EDE9FE'}]}><Ionicons name="lock-closed-outline" size={20} color="#8B5CF6" /></View>
                  <Text style={styles.menuText}>Ubah Kata Sandi</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
              </TouchableOpacity>
              
              <Text style={styles.menuLabel}>Sistem</Text>
              <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
                <View style={styles.menuItemLeft}>
                  <View style={[styles.menuIcon, {backgroundColor: '#FEE2E2'}]}><Ionicons name="log-out-outline" size={20} color="#EF4444" /></View>
                  <Text style={[styles.menuText, {color: '#EF4444', fontWeight: 'bold'}]}>Keluar Akun (Logout)</Text>
                </View>
              </TouchableOpacity>
            </View>
          </ScrollView>
        )}
      </View>

      {/* BOTTOM NAVIGATION */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navBtn} onPress={() => setActiveTab('home')}>
          <Ionicons name={activeTab === 'home' ? 'home' : 'home-outline'} size={26} color={activeTab === 'home' ? '#3B82F6' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'home' && {color: '#3B82F6', fontWeight: '700'}]}>Beranda</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navBtnCenter} onPress={() => setActiveTab('chat')} activeOpacity={0.9}>
          <View style={styles.fabCenter}><Ionicons name="mic-outline" size={32} color="#FFFFFF" /></View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.navBtn} onPress={() => setActiveTab('settings')}>
          <Ionicons name={activeTab === 'settings' ? 'settings' : 'settings-outline'} size={26} color={activeTab === 'settings' ? '#3B82F6' : '#94A3B8'} />
          <Text style={[styles.navText, activeTab === 'settings' && {color: '#3B82F6', fontWeight: '700'}]}>Pengaturan</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ============================================================================
// STYLESHEET
// ============================================================================
const styles = StyleSheet.create({
  // OTENTIKASI UI
  authContainer: { flex: 1, backgroundColor: '#E2E8F0' }, // Latar lebih gelap agar kartu menonjol
  authInner: { flex: 1, justifyContent: 'center', padding: 20 },
  authCard: { backgroundColor: '#FFFFFF', padding: 32, borderRadius: 36, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 30, elevation: 10 },
  authHeader: { alignItems: 'center', marginBottom: 32 },
  logoBox: { width: 80, height: 80, backgroundColor: '#0F172A', borderRadius: 28, justifyContent: 'center', alignItems: 'center', marginBottom: 20, shadowColor: '#0F172A', shadowOpacity: 0.3, shadowRadius: 15, elevation: 5 },
  authTitle: { fontSize: 28, fontWeight: '900', color: '#0F172A', marginBottom: 8, letterSpacing: -0.5 },
  authSubtitle: { fontSize: 15, color: '#64748B', textAlign: 'center' },
  inputWrapper: { marginBottom: 20 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: '#475569', marginBottom: 8, marginLeft: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  inputGroup: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#E2E8F0', borderRadius: 20, paddingHorizontal: 16 },
  inputIcon: { marginRight: 12 },
  authInput: { flex: 1, paddingVertical: 18, fontSize: 16, color: '#0F172A', fontWeight: '500' },
  primaryBtn: { backgroundColor: '#3B82F6', paddingVertical: 20, borderRadius: 20, alignItems: 'center', marginTop: 12, shadowColor: '#3B82F6', shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', letterSpacing: 0.5 },
  dividerBox: { flexDirection: 'row', alignItems: 'center', marginVertical: 24 },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#E2E8F0' },
  dividerText: { marginHorizontal: 16, color: '#94A3B8', fontSize: 12, fontWeight: '700' },
  switchAuthBtn: { alignItems: 'center', backgroundColor: '#F8FAFC', paddingVertical: 16, borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0' },
  switchAuthText: { fontSize: 15, color: '#64748B' },

  // MODAL UI
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContent: { backgroundColor: '#FFFFFF', width: '100%', borderRadius: 32, padding: 28, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 20, elevation: 10 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A', marginBottom: 24, textAlign: 'center' },
  modalInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 16, padding: 16, fontSize: 16, color: '#0F172A' },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 24 },
  modalBtnCancel: { flex: 1, backgroundColor: '#F1F5F9', paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  modalBtnSave: { flex: 1, backgroundColor: '#0F172A', paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
  modalBtnCancelText: { color: '#64748B', fontWeight: '700', fontSize: 16 },
  modalBtnSaveText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },

  // APLIKASI UTAMA
  mainContainer: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingTop: Platform.OS === 'android' ? 40 : 16, paddingBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: '900', color: '#0F172A', letterSpacing: -0.5 },
  headerSubtitle: { fontSize: 14, color: '#64748B', fontWeight: '500', marginTop: 2 },
  contentArea: { flex: 1, paddingHorizontal: 24 },

  dashboardCard: { backgroundColor: '#0F172A', padding: 24, borderRadius: 28, marginBottom: 24, shadowColor: '#0F172A', shadowOpacity: 0.3, shadowRadius: 16, elevation: 8, overflow: 'hidden' },
  dashboardLabel: { color: '#94A3B8', fontSize: 14, fontWeight: '600', marginBottom: 8 },
  dashboardTotal: { color: '#FFFFFF', fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  cardCircle: { position: 'absolute', right: -30, top: -40, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.05)' },
  sectionTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#1E293B' },
  trxCard: { backgroundColor: '#FFFFFF', padding: 18, borderRadius: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 10, elevation: 2 },
  trxLeft: { flexDirection: 'row', alignItems: 'center' },
  trxIcon: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  trxDesc: { fontSize: 16, fontWeight: '700', color: '#0F172A', textTransform: 'capitalize', marginBottom: 2 },
  trxDate: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  trxAmount: { fontSize: 16, fontWeight: '800', color: '#EF4444' },

  chatList: { paddingBottom: 24 },
  msgRow: { flexDirection: 'row', marginBottom: 16 },
  msgUserRow: { justifyContent: 'flex-end' },
  msgAiRow: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '80%', padding: 16, borderRadius: 24 },
  bubbleUser: { backgroundColor: '#3B82F6', borderBottomRightRadius: 6 },
  bubbleAi: { backgroundColor: '#FFFFFF', borderBottomLeftRadius: 6, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 12, elevation: 2 },
  txtUser: { color: '#FFFFFF', fontSize: 16, lineHeight: 24, fontWeight: '500' },
  txtAi: { color: '#1E293B', fontSize: 16, lineHeight: 24, fontWeight: '500' },
  inputBox: { flexDirection: 'row', padding: 12, paddingBottom: Platform.OS === 'ios' ? 24 : 12, backgroundColor: '#FFFFFF', alignItems: 'center', borderTopWidth: 1, borderColor: '#F1F5F9' },
  textInput: { flex: 1, backgroundColor: '#F8FAFC', borderRadius: 24, paddingHorizontal: 20, paddingVertical: 14, fontSize: 16, marginRight: 12, color: '#0F172A', borderWidth: 1, borderColor: '#E2E8F0' },
  sendBtn: { width: 50, height: 50, backgroundColor: '#0F172A', borderRadius: 25, justifyContent: 'center', alignItems: 'center', shadowColor: '#0F172A', shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },

  profileSection: { alignItems: 'center', paddingVertical: 32, backgroundColor: '#FFFFFF', borderRadius: 32, marginBottom: 24, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 20, elevation: 3 },
  avatarLarge: { width: 88, height: 88, backgroundColor: '#3B82F6', borderRadius: 44, justifyContent: 'center', alignItems: 'center', marginBottom: 16, shadowColor: '#3B82F6', shadowOpacity: 0.4, shadowRadius: 12, elevation: 6 },
  profileName: { fontSize: 24, fontWeight: '900', color: '#0F172A', marginBottom: 4 },
  profileEmail: { fontSize: 15, color: '#64748B', fontWeight: '500' },
  settingsMenu: { backgroundColor: '#FFFFFF', borderRadius: 32, padding: 24, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 20, elevation: 3, marginBottom: 40 },
  menuLabel: { fontSize: 13, fontWeight: '800', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 20, marginTop: 8 },
  menuItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  menuItemLeft: { flexDirection: 'row', alignItems: 'center' },
  menuIcon: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  menuText: { fontSize: 17, fontWeight: '700', color: '#1E293B' },

  bottomNav: { flexDirection: 'row', backgroundColor: '#FFFFFF', paddingBottom: Platform.OS === 'ios' ? 28 : 16, paddingTop: 12, paddingHorizontal: 32, justifyContent: 'space-between', alignItems: 'center', borderTopLeftRadius: 36, borderTopRightRadius: 36, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 24, elevation: 20 },
  navBtn: { alignItems: 'center', flex: 1 },
  navText: { fontSize: 12, marginTop: 6, color: '#94A3B8', fontWeight: '600' },
  navBtnCenter: { flex: 1, alignItems: 'center', marginTop: -45 },
  fabCenter: { width: 72, height: 72, backgroundColor: '#3B82F6', borderRadius: 36, justifyContent: 'center', alignItems: 'center', borderWidth: 6, borderColor: '#F8FAFC', shadowColor: '#3B82F6', shadowOpacity: 0.4, shadowRadius: 15, elevation: 10 }
});