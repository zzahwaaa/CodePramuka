import { initializeApp } from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js';
import { 
    getAuth, 
    onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js';
import { 
    getFirestore, 
    doc, 
    getDoc,
    collection,
    addDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    getDocs,
    Timestamp
} from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js';
const firebaseConfig = {
    apiKey: "AIzaSyCUiQmvTD-R_QOyjz4FHNvsLctl6andpOQ",
    authDomain: "pramuka-digital.firebaseapp.com",
    projectId: "pramuka-digital",
    storageBucket: "pramuka-digital.firebasestorage.app",
    messagingSenderId: "814774845774",
    appId: "1:814774845774:web:1a00dee9b262eeb2e1de1f",
    measurementId: "G-56CH008XHF"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const loadingScreen = document.getElementById('loadingScreen');
const mainContent = document.getElementById('mainContent');
const backBtn = document.getElementById('backBtn');
const lastUpdate = document.getElementById('lastUpdate');
const userName = document.getElementById('userName');
const userRole = document.getElementById('userRole');
const adminPanel = document.getElementById('adminPanel');
const totalKas = document.getElementById('totalKas');
const kasBulanIni = document.getElementById('kasBulanIni');
const saldoBersih = document.getElementById('saldoBersih');
const transaksiForm = document.getElementById('transaksiForm');
const anggotaSelect = document.getElementById('anggotaSelect');
const tipeTransaksi = document.getElementById('tipeTransaksi');
const jumlahTransaksi = document.getElementById('jumlahTransaksi');
const tanggalTransaksi = document.getElementById('tanggalTransaksi');
const keteranganTransaksi = document.getElementById('keteranganTransaksi');
const filterBulan = document.getElementById('filterBulan');
const filterTipe = document.getElementById('filterTipe');
const transaksiTableBody = document.getElementById('transaksiTableBody');
const anggotaPanel = document.getElementById('anggotaPanel');
const myTotalKontribusi = document.getElementById('myTotalKontribusi');
const myKasBulanIni = document.getElementById('myKasBulanIni');
const myStatusKas = document.getElementById('myStatusKas');
const periodSelect = document.getElementById('periodSelect');
const personalKasList = document.getElementById('personalKasList');
const submitModal = document.getElementById('submitModal');
const deleteModal = document.getElementById('deleteModal');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
const alertContainer = document.getElementById('alertContainer');
let currentUser = null;
let userData = null;
let allAnggota = [];
let allTransaksi = [];
let deleteTargetId = null;
document.addEventListener('DOMContentLoaded', function() {
    initializeKas();
});
function initializeKas() {
    console.log('Initializing Kas Page...');
    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            console.log('User not authenticated, redirecting to auth page');
            showAlert('Anda harus login terlebih dahulu!', 'error');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1500);
            return;
        }
        if (!user.emailVerified) {
            console.log('Email not verified, redirecting to auth page');
            showAlert('Email belum diverifikasi. Silakan verifikasi terlebih dahulu.', 'warning');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 2000);
            return;
        }
        currentUser = user;
        console.log('User authenticated:', user.email);
        try {
            await loadUserData();
            setupKasPage();
            setupEventListeners();
            
        } catch (error) {
            console.error('Error initializing kas page:', error);
            showAlert('Error loading kas page. Please try again.', 'error');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 3000);
        }
    });
}
async function loadUserData() {
    if (!currentUser) {
        throw new Error('No current user');
    }
    console.log('Loading user data for:', currentUser.uid);
    const userDocRef = doc(db, 'users', currentUser.uid);
    const userDoc = await getDoc(userDocRef);
    if (!userDoc.exists()) {
        throw new Error('User data not found in Firestore');
    }
    userData = userDoc.data();
    console.log('User data loaded:', userData);
}
function setupKasPage() {
    if (!userData) {
        showAlert('User data tidak ditemukan', 'error');
        return;
    }
    console.log('Setting up kas page for role:', userData.role);
    userName.textContent = userData.nama;
    userRole.textContent = userData.role === 'admin' ? 'Administrator' : 'Anggota';
    userRole.className = `user-badge role-${userData.role}`;
    lastUpdate.textContent = `Diperbarui: ${new Date().toLocaleString('id-ID')}`;
    if (tanggalTransaksi) {
        tanggalTransaksi.value = new Date().toISOString().split('T')[0];
    }
    if (userData.role === 'admin') {
        console.log('Displaying admin panel');
        adminPanel.style.display = 'block';
        anggotaPanel.style.display = 'none';
        loadAdminData();   
    } else if (userData.role === 'anggota') {
        console.log('Displaying anggota panel');
        adminPanel.style.display = 'none';
        anggotaPanel.style.display = 'block';
        loadAnggotaData();
    } else {
        showAlert('Role tidak dikenali. Silakan login ulang.', 'error');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 2000);
        return;
    }
    loadingScreen.style.display = 'none';
    mainContent.style.display = 'block';
    mainContent.classList.add('fade-in');
}
async function loadAdminData() {
    try {
        console.log('Loading admin kas data...');       
        await loadAnggotaList();
        await loadAllTransaksi();
        generateMonthFilter();
        calculateSummary();
        renderTransaksiTable();  
    } catch (error) {
        console.error('Error loading admin kas data:', error);
        showAlert('Error loading kas data.', 'error');
    }
}
async function loadAnggotaList() {
    try {
        console.log('Loading anggota list for dropdown...');
        const usersRef = collection(db, 'users');
        const anggotaQuery = query(usersRef, where('role', '==', 'anggota'));
        const querySnapshot = await getDocs(anggotaQuery);
        allAnggota = [];
        querySnapshot.forEach((doc) => {
            allAnggota.push({
                uid: doc.id,
                ...doc.data()
            });
        });
        console.log('Loaded anggota for dropdown:', allAnggota.length);
        allAnggota.sort((a, b) => a.nama.localeCompare(b.nama));
        populateAnggotaDropdown();
    } catch (error) {
        console.error('Error loading anggota list:', error);
        showAlert('Error loading daftar anggota.', 'error');
    }
}
function populateAnggotaDropdown() {
    if (!anggotaSelect) return;
    anggotaSelect.innerHTML = '<option value="">Pilih Anggota</option>';
    allAnggota.forEach(anggota => {
        const option = document.createElement('option');
        option.value = anggota.uid;
        option.textContent = anggota.nama;
        anggotaSelect.appendChild(option);
    });
}
async function loadAllTransaksi() {
    try {
        console.log('Loading all kas transactions...');
        const kasRef = collection(db, 'kas');
        const kasQuery = query(kasRef, orderBy('tanggal', 'desc'));
        const querySnapshot = await getDocs(kasQuery);
        
        allTransaksi = [];
        querySnapshot.forEach((doc) => {
            allTransaksi.push({
                id: doc.id,
                ...doc.data()
            });
        });
        console.log('Loaded all transactions:', allTransaksi.length);
    } catch (error) {
        console.error('Error loading transactions:', error);
        allTransaksi = [];
    }
}
function generateMonthFilter() {
    if (!filterBulan || allTransaksi.length === 0) return;
    const months = new Set();
    allTransaksi.forEach(transaksi => {
        const date = new Date(transaksi.tanggal);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const monthLabel = date.toLocaleDateString('id-ID', { year: 'numeric', month: 'long' });
        months.add(`${monthKey}|${monthLabel}`);
    });
    filterBulan.innerHTML = '<option value="all">Semua Bulan</option>';
    const sortedMonths = Array.from(months).sort((a, b) => b.split('|')[0].localeCompare(a.split('|')[0]));
    sortedMonths.forEach(monthData => {
        const [monthKey, monthLabel] = monthData.split('|');
        const option = document.createElement('option');
        option.value = monthKey;
        option.textContent = monthLabel;
        filterBulan.appendChild(option);
    });
}
function calculateSummary() {
    let totalPemasukan = 0;
    let totalPengeluaran = 0;
    let pemasukanBulanIni = 0;
    let pengeluaranBulanIni = 0;   
    const currentMonth = new Date().toISOString().substr(0, 7); // YYYY-MM
    allTransaksi.forEach(transaksi => {
        const jumlah = parseInt(transaksi.jumlah);
        const transaksiMonth = transaksi.tanggal.substr(0, 7);
        if (transaksi.tipe === 'pemasukan') {
            totalPemasukan += jumlah;
            if (transaksiMonth === currentMonth) {
                pemasukanBulanIni += jumlah;
            }
        } else if (transaksi.tipe === 'pengeluaran') {
            totalPengeluaran += jumlah;
            if (transaksiMonth === currentMonth) {
                pengeluaranBulanIni += jumlah;
            }
        }
    });
    const saldoTotal = totalPemasukan - totalPengeluaran;
    const saldoBulanIni = pemasukanBulanIni - pengeluaranBulanIni;
    if (totalKas) totalKas.textContent = formatRupiah(totalPemasukan);
    if (kasBulanIni) kasBulanIni.textContent = formatRupiah(saldoBulanIni);
    if (saldoBersih) {
        saldoBersih.textContent = formatRupiah(saldoTotal);
        saldoBersih.className = `card-value ${saldoTotal >= 0 ? 'positive' : 'negative'}`;
    }
}
function renderTransaksiTable() {
    if (!transaksiTableBody) return;   
    transaksiTableBody.innerHTML = '';h
    let filteredTransaksi = [...allTransaksi];
    const selectedMonth = filterBulan.value;
    if (selectedMonth !== 'all') {
        filteredTransaksi = filteredTransaksi.filter(transaksi => 
            transaksi.tanggal.startsWith(selectedMonth)
        );
    }
    const selectedType = filterTipe.value;
    if (selectedType !== 'all') {
        filteredTransaksi = filteredTransaksi.filter(transaksi => 
            transaksi.tipe === selectedType
        );
    }
    if (filteredTransaksi.length === 0) {
        transaksiTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="no-data">Tidak ada transaksi ditemukan</td>
            </tr>
        `;
        return;
    }
    filteredTransaksi.forEach(transaksi => {
        const row = document.createElement('tr');
        row.className = `transaksi-row ${transaksi.tipe}`;   
        const formattedDate = new Date(transaksi.tanggal).toLocaleDateString('id-ID', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
        row.innerHTML = `
            <td>${formattedDate}</td>
            <td>${transaksi.nama}</td>
            <td>
                <span class="tipe-badge ${transaksi.tipe}">
                    <i class="fas ${transaksi.tipe === 'pemasukan' ? 'fa-arrow-up' : 'fa-arrow-down'}"></i>
                    ${transaksi.tipe}
                </span>
            </td>
            <td class="amount ${transaksi.tipe}">${formatRupiah(transaksi.jumlah)}</td>
            <td>${transaksi.keterangan || '-'}</td>
            <td>
                <button class="btn-delete" onclick="deleteTransaksi('${transaksi.id}')" title="Hapus">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        transaksiTableBody.appendChild(row);
    });
}
async function loadAnggotaData() {
    try {
        console.log('Loading anggota kas data for:', currentUser.uid);       
        await loadPersonalKasData();
    } catch (error) {
        console.error('Error loading anggota kas data:', error);
        showAlert('Error loading kas data.', 'error');
    }
}
async function loadPersonalKasData() {
    try {
        console.log('Loading personal kas data...');       
        const kasRef = collection(db, 'kas');
        const personalKasQuery = query(
            kasRef, 
            where('uid', '==', currentUser.uid),
            orderBy('tanggal', 'desc')
        );
        const querySnapshot = await getDocs(personalKasQuery);
        const personalTransaksi = [];
        querySnapshot.forEach((doc) => {
            personalTransaksi.push({
                id: doc.id,
                ...doc.data()
            });
        });
        console.log('Loaded personal transactions:', personalTransaksi.length);
        calculatePersonalStats(personalTransaksi);
        renderPersonalKasList(personalTransaksi);
    } catch (error) {
        console.error('Error loading personal kas data:', error);
    }
}

// Calculate Personal Statistics
function calculatePersonalStats(personalTransaksi) {
    let totalKontribusi = 0;
    let kontribusiBulanIni = 0;
    
    const currentMonth = new Date().toISOString().substr(0, 7); // YYYY-MM
    
    personalTransaksi.forEach(transaksi => {
        const jumlah = parseInt(transaksi.jumlah);
        const transaksiMonth = transaksi.tanggal.substr(0, 7);
        
        if (transaksi.tipe === 'pemasukan') {
            totalKontribusi += jumlah;
            if (transaksiMonth === currentMonth) {
                kontribusiBulanIni += jumlah;
            }
        }
    });
    
    // Determine status (contoh: target minimal Rp 20.000 per bulan)
    const targetBulanan = 20000;
    let status = 'Belum Bayar';
    let statusClass = 'belum-bayar';
    
    if (kontribusiBulanIni >= targetBulanan) {
        status = 'Lunas';
        statusClass = 'lunas';
    } else if (kontribusiBulanIni > 0) {
        const kekurangan = targetBulanan - kontribusiBulanIni;
        status = `Kurang ${formatRupiah(kekurangan)}`;
        statusClass = 'kurang';
    }
    if (myTotalKontribusi) myTotalKontribusi.textContent = formatRupiah(totalKontribusi);
    if (myKasBulanIni) myKasBulanIni.textContent = formatRupiah(kontribusiBulanIni);
    if (myStatusKas) {
        myStatusKas.textContent = status;
        myStatusKas.className = `stat-value ${statusClass}`;
    }
}
function renderPersonalKasList(personalTransaksi) {
    if (!personalKasList) return;
    
    personalKasList.innerHTML = '';
    const periodDays = parseInt(periodSelect.value);
    let filteredTransaksi = [...personalTransaksi];
    
    if (periodDays !== 'all') {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - periodDays);
        const cutoffDateStr = cutoffDate.toISOString().split('T')[0];
        
        filteredTransaksi = filteredTransaksi.filter(transaksi => 
            transaksi.tanggal >= cutoffDateStr
        );
    }
    
    if (filteredTransaksi.length === 0) {
        personalKasList.innerHTML = '<div class="no-data">Belum ada transaksi kas.</div>';
        return;
    }
    
    filteredTransaksi.forEach(transaksi => {
        const kasItem = document.createElement('div');
        kasItem.className = `kas-history-item ${transaksi.tipe}`;
        
        const formattedDate = new Date(transaksi.tanggal).toLocaleDateString('id-ID', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });        
        kasItem.innerHTML = `
            <div class="kas-item-date">
                <i class="fas fa-calendar-day"></i>
                <span>${formattedDate}</span>
            </div>
            <div class="kas-item-details">
                <div class="kas-item-type">
                    <i class="fas ${transaksi.tipe === 'pemasukan' ? 'fa-plus-circle' : 'fa-minus-circle'}"></i>
                    <span class="tipe-text">${transaksi.tipe}</span>
                </div>
                <div class="kas-item-amount ${transaksi.tipe}">
                    ${formatRupiah(transaksi.jumlah)}
                </div>
            </div>
            ${transaksi.keterangan ? `<div class="kas-item-note">${transaksi.keterangan}</div>` : ''}
        `;        
        personalKasList.appendChild(kasItem);
    });
}
async function submitTransaksi(e) {
    e.preventDefault();    
    try {
        console.log('Submitting kas transaction...');
        submitModal.style.display = 'flex';
        const selectedAnggotaUid = anggotaSelect.value;
        const selectedAnggota = allAnggota.find(anggota => anggota.uid === selectedAnggotaUid);
        const tipe = tipeTransaksi.value;
        const jumlah = parseInt(jumlahTransaksi.value);
        const tanggal = tanggalTransaksi.value;
        const keterangan = keteranganTransaksi.value.trim();
        if (!selectedAnggota || !tipe || !jumlah || !tanggal) {
            showAlert('Semua field wajib harus diisi!', 'error');
            submitModal.style.display = 'none';
            return;
        }
        
        if (jumlah <= 0) {
            showAlert('Jumlah harus lebih dari 0!', 'error');
            submitModal.style.display = 'none';
            return;
        }
        const transaksiData = {
            uid: selectedAnggotaUid,
            nama: selectedAnggota.nama,
            tipe: tipe,
            jumlah: jumlah,
            tanggal: tanggal,
            keterangan: keterangan || '',
            createdBy: currentUser.uid,
            createdAt: Timestamp.now()
        };
        console.log('Transaction data:', transaksiData);
        const kasRef = collection(db, 'kas');
        await addDoc(kasRef, transaksiData);
        console.log('Transaction saved successfully');
        submitModal.style.display = 'none';
        showAlert('Transaksi kas berhasil ditambahkan!', 'success');
        transaksiForm.reset();
        tanggalTransaksi.value = new Date().toISOString().split('T')[0];
        await loadAllTransaksi();
        calculateSummary();
        renderTransaksiTable();
        generateMonthFilter();        
    } catch (error) {
        console.error('Error submitting transaction:', error);
        submitModal.style.display = 'none';
        showAlert('Error menyimpan transaksi. Silakan coba lagi.', 'error');
    }
}
async function deleteTransaksi(transaksiId) {
    try {
        console.log('Preparing to delete transaction:', transaksiId);
        
        deleteTargetId = transaksiId;
        deleteModal.style.display = 'flex';       
    } catch (error) {
        console.error('Error preparing delete:', error);
        showAlert('Error preparing delete.', 'error');
    }
}
async function confirmDelete() {
    try {
        console.log('Confirming delete for:', deleteTargetId);
        
        if (!deleteTargetId) {
            showAlert('ID transaksi tidak valid.', 'error');
            return;
        }
        await deleteDoc(doc(db, 'kas', deleteTargetId));        
        console.log('Transaction deleted successfully');
        deleteModal.style.display = 'none';
        deleteTargetId = null;
        showAlert('Transaksi berhasil dihapus!', 'success');
        await loadAllTransaksi();
        calculateSummary();
        renderTransaksiTable();
        generateMonthFilter();        
    } catch (error) {
        console.error('Error deleting transaction:', error);
        showAlert('Error menghapus transaksi.', 'error');
    }
}
function setupEventListeners() {
    backBtn.addEventListener('click', () => {
        if (userData.role === 'admin') {
            window.location.href = 'home_admin.html';
        } else {
            window.location.href = 'home_anggota.html';
        }
    });
    if (userData.role === 'admin') {
        transaksiForm.addEventListener('submit', submitTransaksi);
        filterBulan.addEventListener('change', renderTransaksiTable);
        filterTipe.addEventListener('change', renderTransaksiTable);
        confirmDeleteBtn.addEventListener('click', confirmDelete);
        cancelDeleteBtn.addEventListener('click', () => {
            deleteModal.style.display = 'none';
            deleteTargetId = null;
        });
        deleteModal.addEventListener('click', (e) => {
            if (e.target === deleteModal) {
                deleteModal.style.display = 'none';
                deleteTargetId = null;
            }
        });
    }
    if (userData.role === 'anggota') {
        periodSelect.addEventListener('change', async () => {
            await loadPersonalKasData();
        });
    }
}
function formatRupiah(amount) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0
    }).format(amount);
}
function showAlert(message, type = 'info') {
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.innerHTML = `
        <span>${message}</span>
        <button class="alert-close" onclick="this.parentElement.remove()">×</button>
    `;
    
    alertContainer.appendChild(alert);
    setTimeout(() => {
        if (alert.parentElement) {
            alert.remove();
        }
    }, 5000);
}
window.deleteTransaksi = deleteTransaksi;
document.addEventListener('visibilitychange', function() {
    if (!document.hidden && !currentUser) {
        console.log('Page visible but no user, redirecting to auth');
        window.location.href = 'index.html';
    }
});
window.addEventListener('popstate', function() {
    if (!currentUser) {
        console.log('Navigation detected, re-checking auth...');
        window.location.href = 'index.html';
    }
});