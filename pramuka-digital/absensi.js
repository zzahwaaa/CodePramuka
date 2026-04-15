import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { 
    getAuth, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";
import { 
    getFirestore, 
    collection, 
    addDoc, 
    getDocs, 
    doc,
    query,
    where,
    Timestamp,
    getDoc,
    updateDoc,
    setDoc
} from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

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

let currentUser = null;
let currentUserRole = null;
let currentUserData = null;
let allAbsensi = [];
let allUsers = [];

onAuthStateChanged(auth, async (user) => {
    if (user) {
        currentUser = user;
        await loadUserRole();
        await initializePage();
    } else {
        window.location.href = 'index.html';
    }
});

async function loadUserRole() {
    try {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        if (userDoc.exists()) {
            currentUserData = userDoc.data();
            currentUserRole = currentUserData.role;
            document.getElementById('userName').textContent = currentUserData.nama || currentUser.email;
            document.getElementById('userRole').textContent = currentUserRole === 'admin' ? 'Administrator' : 'Anggota';
            document.getElementById('userRole').className = `user-badge role-${currentUserRole}`;
        }
    } catch (error) {
        console.error('Error loading user role:', error);
        showAlert('Gagal memuat data pengguna', 'error');
    }
}

async function initializePage() {
    try {
        const today = new Date();
        const dateStr = today.toLocaleDateString('id-ID', { 
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
        });
        document.getElementById('currentDate').textContent = dateStr;
        
        const todayISO = today.toISOString().split('T')[0];
        const tanggalInput = document.getElementById('tanggalAbsen');
        if (tanggalInput) tanggalInput.value = todayISO;
        
        await loadUsers();
        
        if (currentUserRole === 'admin') {
            document.getElementById('adminPanel').style.display = 'block';
            await loadAdminData();
        } else {
            document.getElementById('anggotaPanel').style.display = 'block';
            await loadAnggotaData();
        }
        
        document.getElementById('loadingScreen').style.display = 'none';
        document.getElementById('mainContent').style.display = 'block';
        setupEventListeners();
        
    } catch (error) {
        console.error('Error initializing page:', error);
        showAlert('Gagal memuat halaman', 'error');
    }
}

async function loadUsers() {
    try {
        const usersSnapshot = await getDocs(collection(db, 'users'));
        allUsers = [];
        usersSnapshot.forEach(doc => {
            allUsers.push({ uid: doc.id, ...doc.data() });
        });
    } catch (error) {
        console.error('Error loading users:', error);
    }
}

async function loadAdminData() {
    try {
        const absensiSnapshot = await getDocs(collection(db, 'absensi'));
        allAbsensi = [];
        absensiSnapshot.forEach(doc => {
            allAbsensi.push({ id: doc.id, ...doc.data() });
        });
        await displayAdminAbsensi();
    } catch (error) {
        console.error('Error loading admin data:', error);
        showAlert('Gagal memuat data absensi', 'error');
    }
}

async function displayAdminAbsensi() {
    const tbody = document.getElementById('attendanceTableBody');
    tbody.innerHTML = '';
    
    const filterTanggal = document.getElementById('filterTanggal').value;
    const filterStatus = document.getElementById('filterStatus').value;
    const searchText = document.getElementById('searchAnggota').value.toLowerCase();
    const anggotaUsers = allUsers.filter(u => u.role === 'anggota');
    
    if (anggotaUsers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">Tidak ada data anggota</td></tr>';
        return;
    }
    
    let attendanceData = [];
    
    for (const user of anggotaUsers) {
        if (searchText && !user.nama.toLowerCase().includes(searchText)) continue;
        
        let userAbsensi = null;
        if (filterTanggal) {
            userAbsensi = allAbsensi.find(a => a.uid === user.uid && a.tanggal === filterTanggal);
        }
        
        if (filterTanggal && userAbsensi) {
            attendanceData.push({
                nama: user.nama, email: user.email,
                status: userAbsensi.status,
                keterangan: userAbsensi.keterangan || '-',
                waktu: userAbsensi.createdAt ? formatTimestamp(userAbsensi.createdAt) : '-'
            });
        } else if (filterTanggal && !userAbsensi) {
            if (filterStatus === 'all' || filterStatus === 'belum') {
                attendanceData.push({
                    nama: user.nama, email: user.email,
                    status: 'belum', keterangan: 'Belum melakukan absensi', waktu: '-'
                });
            }
        } else if (!filterTanggal) {
            const userAllAbsensi = allAbsensi.filter(a => a.uid === user.uid);
            if (userAllAbsensi.length > 0) {
                userAllAbsensi.forEach(a => {
                    attendanceData.push({
                        nama: user.nama, email: user.email,
                        status: a.status, keterangan: a.keterangan || '-',
                        waktu: a.createdAt ? formatTimestamp(a.createdAt) : '-',
                        tanggal: a.tanggal
                    });
                });
            }
        }
    }
    
    if (filterStatus !== 'all') {
        attendanceData = attendanceData.filter(a => a.status === filterStatus);
    }
    
    updateSummary(attendanceData);
    
    if (attendanceData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center">Tidak ada data</td></tr>';
        return;
    }
    
    attendanceData.forEach((data, index) => {
        const row = document.createElement('tr');
        const statusClass = data.status === 'belum' ? 'status-badge' : `status-badge ${data.status}`;
        const statusText = data.status === 'hadir' ? 'Hadir' :
                          data.status === 'izin' ? 'Izin' :
                          data.status === 'sakit' ? 'Sakit' :
                          data.status === 'alpha' ? 'Alpha' : 'Belum Absen';
        row.innerHTML = `
            <td>${index + 1}</td>
            <td><strong>${data.nama}</strong></td>
            <td>${data.email}</td>
            <td><span class="${statusClass}">${statusText}</span></td>
            <td>${data.keterangan}</td>
            <td>${data.waktu}</td>
        `;
        tbody.appendChild(row);
    });
}

function updateSummary(data) {
    document.getElementById('summaryHadir').textContent = data.filter(d => d.status === 'hadir').length;
    document.getElementById('summaryIzin').textContent = data.filter(d => d.status === 'izin').length;
    document.getElementById('summarySakit').textContent = data.filter(d => d.status === 'sakit').length;
    document.getElementById('summaryAlpha').textContent = data.filter(d => d.status === 'alpha').length;
    document.getElementById('summaryBelum').textContent = data.filter(d => d.status === 'belum').length;
}

async function loadAnggotaData() {
    try {
        const absensiQuery = query(collection(db, 'absensi'), where('uid', '==', currentUser.uid));
        const absensiSnapshot = await getDocs(absensiQuery);
        const personalAbsensi = [];
        
        absensiSnapshot.forEach(doc => {
            personalAbsensi.push({ id: doc.id, ...doc.data() });
        });
        
        personalAbsensi.sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
        
        const today = new Date().toISOString().split('T')[0];
        const todayAbsensi = personalAbsensi.find(a => a.tanggal === today);
        
        if (todayAbsensi) {
            const formSection = document.querySelector('.absensi-form-section');
            if (formSection) formSection.style.display = 'none';
            document.getElementById('todayStatusSection').style.display = 'block';
            displayTodayStatus(todayAbsensi);
        }
        
        calculateStats(personalAbsensi);
        displayRiwayat(personalAbsensi);
        
    } catch (error) {
        console.error('Error loading anggota data:', error);
        showAlert('Gagal memuat data absensi', 'error');
    }
}

function displayTodayStatus(absensi) {
    const content = document.getElementById('todayStatusContent');
    const statusClass = absensi.status;
    const statusText = absensi.status === 'hadir' ? 'Hadir' :
                      absensi.status === 'izin' ? 'Izin' :
                      absensi.status === 'sakit' ? 'Sakit' : 'Alpha';
    const statusIcon = absensi.status === 'hadir' ? 'fa-check-circle' :
                       absensi.status === 'izin' ? 'fa-file-alt' :
                       absensi.status === 'sakit' ? 'fa-notes-medical' : 'fa-times-circle';
    content.innerHTML = `
        <div class="status-display ${statusClass}">
            <div class="status-icon"><i class="fas ${statusIcon}"></i></div>
            <div class="status-details">
                <h4>Status: <span class="status-badge ${statusClass}">${statusText}</span></h4>
                <p><strong>Tanggal:</strong> ${formatDate(absensi.tanggal)}</p>
                ${absensi.keterangan ? `<p><strong>Keterangan:</strong> ${absensi.keterangan}</p>` : ''}
                <p><strong>Waktu submit:</strong> ${formatTimestamp(absensi.createdAt)}</p>
            </div>
        </div>
    `;
}

function calculateStats(absensiList) {
    document.getElementById('totalHadir').textContent = absensiList.filter(a => a.status === 'hadir').length;
    document.getElementById('totalIzin').textContent = absensiList.filter(a => a.status === 'izin').length;
    document.getElementById('totalSakit').textContent = absensiList.filter(a => a.status === 'sakit').length;
    document.getElementById('totalAlpha').textContent = absensiList.filter(a => a.status === 'alpha').length;
}

function displayRiwayat(absensiList) {
    const container = document.getElementById('riwayatAbsensi');
    container.innerHTML = '';
    
    const periodDays = parseInt(document.getElementById('periodFilter').value);
    let filteredAbsensi = absensiList;
    
    if (!isNaN(periodDays)) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - periodDays);
        const cutoffStr = cutoffDate.toISOString().split('T')[0];
        filteredAbsensi = absensiList.filter(a => a.tanggal >= cutoffStr);
    }
    
    if (filteredAbsensi.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-clipboard-list"></i>
                <h3>Belum Ada Riwayat Absensi</h3>
                <p>Anda belum pernah melakukan absensi.</p>
            </div>
        `;
        return;
    }
    
    filteredAbsensi.forEach(absensi => {
        const item = document.createElement('div');
        item.className = `riwayat-item ${absensi.status}`;
        const statusIcon = absensi.status === 'hadir' ? 'fa-check-circle' :
                          absensi.status === 'izin' ? 'fa-file-alt' :
                          absensi.status === 'sakit' ? 'fa-notes-medical' : 'fa-times-circle';
        const statusText = absensi.status === 'hadir' ? 'Hadir' :
                          absensi.status === 'izin' ? 'Izin' :
                          absensi.status === 'sakit' ? 'Sakit' : 'Alpha';
        item.innerHTML = `
            <div class="riwayat-header">
                <div class="riwayat-icon"><i class="fas ${statusIcon}"></i></div>
                <div class="riwayat-info">
                    <h4>${formatDate(absensi.tanggal)}</h4>
                    <span class="status-badge ${absensi.status}">${statusText}</span>
                </div>
            </div>
            ${absensi.keterangan ? `<div class="riwayat-body"><p><strong>Keterangan:</strong> ${absensi.keterangan}</p></div>` : ''}
            <div class="riwayat-footer">
                <small><i class="fas fa-clock"></i> ${formatTimestamp(absensi.createdAt)}</small>
            </div>
        `;
        container.appendChild(item);
    });
}

async function submitAbsensi() {
    try {
        const tanggal = document.getElementById('tanggalAbsen').value;
        const statusRadios = document.getElementsByName('statusAbsen');
        let status = null;
        
        for (const radio of statusRadios) {
            if (radio.checked) { status = radio.value; break; }
        }
        
        if (!tanggal) { showAlert('Mohon pilih tanggal absensi', 'error'); return; }
        if (!status) { showAlert('Mohon pilih status kehadiran', 'error'); return; }
        
        const keterangan = document.getElementById('keteranganAbsen').value.trim();
        
        if ((status === 'izin' || status === 'sakit') && keterangan.length < 10) {
            showAlert('Keterangan minimal 10 karakter untuk status Izin/Sakit', 'error');
            return;
        }
        
        const existingSnapshot = await getDocs(query(
            collection(db, 'absensi'),
            where('uid', '==', currentUser.uid),
            where('tanggal', '==', tanggal)
        ));
        
        if (!existingSnapshot.empty) {
            showAlert(`Anda sudah absen untuk tanggal ${formatDate(tanggal)}`, 'error');
            return;
        }
        
        showLoadingModal('Menyimpan absensi...');
        
        await addDoc(collection(db, 'absensi'), {
            uid: currentUser.uid,
            nama: currentUserData.nama,
            email: currentUser.email,
            tanggal: tanggal,
            status: status,
            keterangan: keterangan || '',
            createdAt: Timestamp.now()
        });
        
        hideLoadingModal();
        showAlert('Absensi berhasil disimpan!', 'success');        
        await loadAnggotaData();
        const formEl = document.querySelector('.absensi-form-section form');
        if (formEl) formEl.reset();
        const keteranganGroup = document.getElementById('keteranganGroup');
        if (keteranganGroup) keteranganGroup.style.display = 'none';
        
        const todayISO = new Date().toISOString().split('T')[0];
        const tanggalInput = document.getElementById('tanggalAbsen');
        if (tanggalInput) tanggalInput.value = todayISO;       
    } catch (error) {
        console.error('Error submitting absensi:', error);
        hideLoadingModal();
        showAlert('Gagal menyimpan absensi', 'error');
    }
}
function setupEventListeners() {
    document.getElementById('backBtn').addEventListener('click', () => {
        window.location.href = currentUserRole === 'admin' ? 'home_admin.html' : 'home_anggota.html';
    });
    if (currentUserRole === 'anggota') {
        document.getElementsByName('statusAbsen').forEach(radio => {
            radio.addEventListener('change', function() {
                const keteranganGroup = document.getElementById('keteranganGroup');
                if (this.value === 'izin' || this.value === 'sakit') {
                    keteranganGroup.style.display = 'block';
                    document.getElementById('keteranganAbsen').required = true;
                } else {
                    keteranganGroup.style.display = 'none';
                    document.getElementById('keteranganAbsen').required = false;
                }
            });
        });
        document.getElementById('submitAbsenBtn').addEventListener('click', submitAbsensi);
        document.getElementById('periodFilter').addEventListener('change', async () => await loadAnggotaData());
    }   
    if (currentUserRole === 'admin') {
        document.getElementById('applyFilterBtn').addEventListener('click', displayAdminAbsensi);
        document.getElementById('searchAnggota').addEventListener('keyup', (e) => {
            if (e.key === 'Enter') displayAdminAbsensi();
        });
    }
}
function formatDate(dateString) {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' });
}
function formatTimestamp(timestamp) {
    if (!timestamp) return '-';
    return timestamp.toDate().toLocaleDateString('id-ID', { 
        year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' 
    });
}
function showAlert(message, type = 'info') {
    const alertContainer = document.getElementById('alertContainer');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.innerHTML = `<span class="message-text">${message}</span>`;
    alertContainer.appendChild(alert);
    setTimeout(() => alert.remove(), 3000);
}
function showLoadingModal(message = 'Memproses...') {
    document.getElementById('loadingText').textContent = message;
    document.getElementById('loadingModal').style.display = 'flex';
}
function hideLoadingModal() {
    document.getElementById('loadingModal').style.display = 'none';
}