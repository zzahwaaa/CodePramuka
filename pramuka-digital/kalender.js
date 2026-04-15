// Import Firebase modules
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
    orderBy,
    getDocs,
    Timestamp
} from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js';

// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyCUiQmvTD-R_QOyjz4FHNvsLctl6andpOQ",
    authDomain: "pramuka-digital.firebaseapp.com",
    projectId: "pramuka-digital",
    storageBucket: "pramuka-digital.firebasestorage.app",
    messagingSenderId: "814774845774",
    appId: "1:814774845774:web:1a00dee9b262eeb2e1de1f",
    measurementId: "G-56CH008XHF"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// DOM Elements
const loadingScreen = document.getElementById('loadingScreen');
const mainContent = document.getElementById('mainContent');
const backBtn = document.getElementById('backBtn');
const totalKegiatan = document.getElementById('totalKegiatan');
const userName = document.getElementById('userName');
const userRole = document.getElementById('userRole');

// Admin Panel Elements
const adminPanel = document.getElementById('adminPanel');
const kegiatanForm = document.getElementById('kegiatanForm');
const judulKegiatan = document.getElementById('judulKegiatan');
const tanggalKegiatan = document.getElementById('tanggalKegiatan');
const deskripsiKegiatan = document.getElementById('deskripsiKegiatan');
const resetFormBtn = document.getElementById('resetFormBtn');

// List Elements
const listTitle = document.getElementById('listTitle');
const filterBulan = document.getElementById('filterBulan');
const filterStatus = document.getElementById('filterStatus');
const kegiatanGrid = document.getElementById('kegiatanGrid');

// Stats Elements
const upcomingCount = document.getElementById('upcomingCount');
const todayCount = document.getElementById('todayCount');
const totalCount = document.getElementById('totalCount');

// Modal Elements
const submitModal = document.getElementById('submitModal');
const detailModal = document.getElementById('detailModal');
const detailJudul = document.getElementById('detailJudul');
const detailTanggal = document.getElementById('detailTanggal');
const detailStatus = document.getElementById('detailStatus');
const detailDeskripsi = document.getElementById('detailDeskripsi');
const closeDetailBtn = document.getElementById('closeDetailBtn');
const adminActions = document.getElementById('adminActions');
const deleteKegiatanBtn = document.getElementById('deleteKegiatanBtn');

const deleteModal = document.getElementById('deleteModal');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');

const alertContainer = document.getElementById('alertContainer');

// Global Variables
let currentUser = null;
let userData = null;
let allKegiatan = [];
let selectedKegiatanId = null;

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeKalender();
});

// Initialize Kalender Page
function initializeKalender() {
    console.log('Initializing Kalender Page...');
    
    // AUTH GUARD: Monitor authentication state
    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            // Jika user belum login, redirect ke index.html
            console.log('User not authenticated, redirecting to auth page');
            showAlert('Anda harus login terlebih dahulu!', 'error');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1500);
            return;
        }

        // Jika email belum diverifikasi, redirect ke index.html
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
            // Load user data dari Firestore untuk mendapatkan role
            await loadUserData();
            
            // Setup halaman berdasarkan role
            setupKalenderPage();
            
            // Setup event listeners
            setupEventListeners();
            
            // Load semua kegiatan
            await loadAllKegiatan();
            
        } catch (error) {
            console.error('Error initializing kalender page:', error);
            showAlert('Error loading kalender page. Please try again.', 'error');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 3000);
        }
    });
}

// Load User Data dari Firestore untuk mendapatkan role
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

// Setup Kalender Page berdasarkan Role
function setupKalenderPage() {
    if (!userData) {
        showAlert('User data tidak ditemukan', 'error');
        return;
    }

    console.log('Setting up kalender page for role:', userData.role);

    // Update header information
    userName.textContent = userData.nama;
    userRole.textContent = userData.role === 'admin' ? 'Administrator' : 'Anggota';
    userRole.className = `user-badge role-${userData.role}`;
    
    // Set default date untuk admin form (hari ini)
    if (tanggalKegiatan) {
        tanggalKegiatan.value = new Date().toISOString().split('T')[0];
        // Set minimum date ke hari ini
        tanggalKegiatan.min = new Date().toISOString().split('T')[0];
    }

    // AUTH GUARD & ROLE-BASED DISPLAY: Tampilkan panel sesuai role
    if (userData.role === 'admin') {
        console.log('Displaying admin panel');
        adminPanel.style.display = 'block';
        listTitle.textContent = 'Kelola Kegiatan';
        
    } else if (userData.role === 'anggota') {
        console.log('Displaying anggota view (read-only)');
        adminPanel.style.display = 'none';
        listTitle.textContent = 'Daftar Kegiatan';
        
    } else {
        // Role tidak dikenali, redirect ke auth
        showAlert('Role tidak dikenali. Silakan login ulang.', 'error');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 2000);
        return;
    }

    // Hide loading screen dan tampilkan main content
    loadingScreen.style.display = 'none';
    mainContent.style.display = 'block';
    mainContent.classList.add('fade-in');
}

// Load Semua Kegiatan dari Firestore
async function loadAllKegiatan() {
    try {
        console.log('Loading all kegiatan...');
        
        // Query collection kegiatan, order by tanggal ascending (terlama dulu)
        const kegiatanRef = collection(db, 'kegiatan');
        const kegiatanQuery = query(kegiatanRef, orderBy('tanggal', 'asc'));
        const querySnapshot = await getDocs(kegiatanQuery);
        
        allKegiatan = [];
        querySnapshot.forEach((doc) => {
            allKegiatan.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        console.log('Loaded kegiatan:', allKegiatan.length);
        
        // Update summary information
        updateSummary();
        
        // Generate filter options
        generateFilterOptions();
        
        // Render kegiatan grid
        renderKegiatanGrid();
        
    } catch (error) {
        console.error('Error loading kegiatan:', error);
        showAlert('Error loading kegiatan data.', 'error');
    }
}

// Update Summary Information
function updateSummary() {
    const today = new Date().toISOString().split('T')[0];
    let upcomingCountNum = 0;
    let todayCountNum = 0;
    const totalCountNum = allKegiatan.length;
    
    allKegiatan.forEach(kegiatan => {
        if (kegiatan.tanggal === today) {
            todayCountNum++;
        } else if (kegiatan.tanggal > today) {
            upcomingCountNum++;
        }
    });
    
    // Update DOM elements
    totalKegiatan.textContent = `Total: ${totalCountNum} kegiatan`;
    upcomingCount.textContent = upcomingCountNum;
    todayCount.textContent = todayCountNum;
    totalCount.textContent = totalCountNum;
}

// Generate Filter Options
function generateFilterOptions() {
    if (!filterBulan || allKegiatan.length === 0) return;
    
    const months = new Set();
    
    allKegiatan.forEach(kegiatan => {
        const date = new Date(kegiatan.tanggal);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const monthLabel = date.toLocaleDateString('id-ID', { year: 'numeric', month: 'long' });
        months.add(`${monthKey}|${monthLabel}`);
    });
    
    // Clear existing options (kecuali option pertama)
    filterBulan.innerHTML = '<option value="all">Semua Bulan</option>';
    
    // Sort months descending (terbaru dulu)
    const sortedMonths = Array.from(months).sort((a, b) => b.split('|')[0].localeCompare(a.split('|')[0]));
    
    sortedMonths.forEach(monthData => {
        const [monthKey, monthLabel] = monthData.split('|');
        const option = document.createElement('option');
        option.value = monthKey;
        option.textContent = monthLabel;
        filterBulan.appendChild(option);
    });
}

// Render Kegiatan Grid
function renderKegiatanGrid() {
    if (!kegiatanGrid) return;
    
    kegiatanGrid.innerHTML = '';
    
    // Filter kegiatan berdasarkan filter yang dipilih
    let filteredKegiatan = [...allKegiatan];
    
    // Filter by month
    const selectedMonth = filterBulan.value;
    if (selectedMonth !== 'all') {
        filteredKegiatan = filteredKegiatan.filter(kegiatan => 
            kegiatan.tanggal.startsWith(selectedMonth)
        );
    }
    
    // Filter by status
    const selectedStatus = filterStatus.value;
    const today = new Date().toISOString().split('T')[0];
    
    if (selectedStatus !== 'all') {
        filteredKegiatan = filteredKegiatan.filter(kegiatan => {
            switch (selectedStatus) {
                case 'upcoming':
                    return kegiatan.tanggal > today;
                case 'today':
                    return kegiatan.tanggal === today;
                case 'past':
                    return kegiatan.tanggal < today;
                default:
                    return true;
            }
        });
    }
    
    if (filteredKegiatan.length === 0) {
        kegiatanGrid.innerHTML = '<div class="no-data">Tidak ada kegiatan ditemukan</div>';
        return;
    }
    
    // Sort filtered results: today first, then upcoming, then past
    filteredKegiatan.sort((a, b) => {
        const dateA = a.tanggal;
        const dateB = b.tanggal;
        
        if (dateA === today && dateB !== today) return -1;
        if (dateB === today && dateA !== today) return 1;
        
        return dateA.localeCompare(dateB);
    });
    
    filteredKegiatan.forEach(kegiatan => {
        const kegiatanCard = document.createElement('div');
        kegiatanCard.className = 'kegiatan-card';
        kegiatanCard.dataset.id = kegiatan.id;
        
        // Determine status and color
        const status = getKegiatanStatus(kegiatan.tanggal);
        kegiatanCard.classList.add(status.class);
        
        const formattedDate = new Date(kegiatan.tanggal).toLocaleDateString('id-ID', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        
        // Truncate description jika terlalu panjang
        const shortDescription = kegiatan.deskripsi.length > 100 ? 
            kegiatan.deskripsi.substring(0, 100) + '...' : 
            kegiatan.deskripsi;
        
        kegiatanCard.innerHTML = `
            <div class="kegiatan-header">
                <h3 class="kegiatan-title">${kegiatan.judul}</h3>
                <span class="kegiatan-status ${status.class}">
                    <i class="fas ${status.icon}"></i>
                    ${status.text}
                </span>
            </div>
            <div class="kegiatan-date">
                <i class="fas fa-calendar"></i>
                ${formattedDate}
            </div>
            <div class="kegiatan-description">
                ${shortDescription}
            </div>
            <div class="kegiatan-actions">
                <button class="btn-detail" onclick="showKegiatanDetail('${kegiatan.id}')">
                    <i class="fas fa-eye"></i> Lihat Detail
                </button>
            </div>
        `;
        
        // Add click handler untuk card
        kegiatanCard.addEventListener('click', (e) => {
            if (!e.target.classList.contains('btn-detail')) {
                showKegiatanDetail(kegiatan.id);
            }
        });
        
        kegiatanGrid.appendChild(kegiatanCard);
    });
}

// Get Kegiatan Status
function getKegiatanStatus(tanggal) {
    const today = new Date().toISOString().split('T')[0];
    
    if (tanggal === today) {
        return {
            class: 'today',
            icon: 'fa-calendar-day',
            text: 'Hari Ini'
        };
    } else if (tanggal > today) {
        return {
            class: 'upcoming',
            icon: 'fa-clock',
            text: 'Mendatang'
        };
    } else {
        return {
            class: 'past',
            icon: 'fa-history',
            text: 'Selesai'
        };
    }
}

// Show Kegiatan Detail Modal
function showKegiatanDetail(kegiatanId) {
    const kegiatan = allKegiatan.find(k => k.id === kegiatanId);
    if (!kegiatan) {
        showAlert('Kegiatan tidak ditemukan.', 'error');
        return;
    }
    
    console.log('Showing detail for kegiatan:', kegiatan.judul);
    
    selectedKegiatanId = kegiatanId;
    
    // Populate modal content
    detailJudul.textContent = kegiatan.judul;
    
    const formattedDate = new Date(kegiatan.tanggal).toLocaleDateString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    detailTanggal.textContent = formattedDate;
    
    const status = getKegiatanStatus(kegiatan.tanggal);
    detailStatus.innerHTML = `<i class="fas ${status.icon}"></i> ${status.text}`;
    detailStatus.className = `status-badge ${status.class}`;
    
    detailDeskripsi.textContent = kegiatan.deskripsi;
    
    // Show/hide admin actions berdasarkan role
    if (userData.role === 'admin') {
        adminActions.style.display = 'flex';
    } else {
        adminActions.style.display = 'none';
    }
    
    // Show modal
    detailModal.style.display = 'flex';
}

// Submit Kegiatan Baru (Admin only)
async function submitKegiatan(e) {
    e.preventDefault();
    
    try {
        console.log('Submitting new kegiatan...');
        
        // Show loading modal
        submitModal.style.display = 'flex';
        
        // Get form data
        const judul = judulKegiatan.value.trim();
        const tanggal = tanggalKegiatan.value;
        const deskripsi = deskripsiKegiatan.value.trim();
        
        // Validasi
        if (!judul || !tanggal || !deskripsi) {
            showAlert('Semua field wajib harus diisi!', 'error');
            submitModal.style.display = 'none';
            return;
        }
        
        // Cek tanggal tidak boleh di masa lalu
        const selectedDate = new Date(tanggal);
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Reset time untuk comparison
        
        if (selectedDate < today) {
            showAlert('Tanggal kegiatan tidak boleh di masa lalu!', 'error');
            submitModal.style.display = 'none';
            return;
        }
        
        // Prepare kegiatan data sesuai struktur yang diminta
        const kegiatanData = {
            judul: judul,
            tanggal: tanggal,
            deskripsi: deskripsi,
            createdBy: currentUser.uid,
            createdAt: Timestamp.now()
        };
        
        console.log('Kegiatan data:', kegiatanData);
        
        // Save to Firestore collection 'kegiatan'
        const kegiatanRef = collection(db, 'kegiatan');
        await addDoc(kegiatanRef, kegiatanData);
        
        console.log('Kegiatan saved successfully');
        
        // Hide loading modal
        submitModal.style.display = 'none';
        
        // Show success message
        showAlert('Kegiatan berhasil ditambahkan!', 'success');
        
        // Reset form
        kegiatanForm.reset();
        tanggalKegiatan.value = new Date().toISOString().split('T')[0];
        
        // Reload data
        await loadAllKegiatan();
        
    } catch (error) {
        console.error('Error submitting kegiatan:', error);
        submitModal.style.display = 'none';
        showAlert('Error menambahkan kegiatan. Silakan coba lagi.', 'error');
    }
}

// Delete Kegiatan (Admin only)
async function deleteKegiatan() {
    try {
        console.log('Deleting kegiatan:', selectedKegiatanId);
        
        if (!selectedKegiatanId) {
            showAlert('ID kegiatan tidak valid.', 'error');
            return;
        }
        
        // Delete from Firestore
        await deleteDoc(doc(db, 'kegiatan', selectedKegiatanId));
        
        console.log('Kegiatan deleted successfully');
        
        // Hide modals
        deleteModal.style.display = 'none';
        detailModal.style.display = 'none';
        selectedKegiatanId = null;
        
        // Show success message
        showAlert('Kegiatan berhasil dihapus!', 'success');
        
        // Reload data
        await loadAllKegiatan();
        
    } catch (error) {
        console.error('Error deleting kegiatan:', error);
        showAlert('Error menghapus kegiatan.', 'error');
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // Back button - redirect based on role
    backBtn.addEventListener('click', () => {
        if (userData.role === 'admin') {
            window.location.href = 'home_admin.html';
        } else {
            window.location.href = 'home_anggota.html';
        }
    });
    
    // Admin-specific event listeners
    if (userData.role === 'admin') {
        // Form submit
        kegiatanForm.addEventListener('submit', submitKegiatan);
        
        // Reset form button
        resetFormBtn.addEventListener('click', () => {
            kegiatanForm.reset();
            tanggalKegiatan.value = new Date().toISOString().split('T')[0];
        });
        
        // Delete kegiatan button
        deleteKegiatanBtn.addEventListener('click', () => {
            deleteModal.style.display = 'flex';
        });
        
        // Delete confirmation handlers
        confirmDeleteBtn.addEventListener('click', deleteKegiatan);
        cancelDeleteBtn.addEventListener('click', () => {
            deleteModal.style.display = 'none';
        });
    }
    
    // Filter changes (untuk admin & anggota)
    filterBulan.addEventListener('change', renderKegiatanGrid);
    filterStatus.addEventListener('change', renderKegiatanGrid);
    
    // Detail modal handlers
    closeDetailBtn.addEventListener('click', () => {
        detailModal.style.display = 'none';
        selectedKegiatanId = null;
    });
    
    // Close modals when clicking outside
    detailModal.addEventListener('click', (e) => {
        if (e.target === detailModal) {
            detailModal.style.display = 'none';
            selectedKegiatanId = null;
        }
    });
    
    deleteModal.addEventListener('click', (e) => {
        if (e.target === deleteModal) {
            deleteModal.style.display = 'none';
        }
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // ESC key to close modals
        if (e.key === 'Escape') {
            detailModal.style.display = 'none';
            deleteModal.style.display = 'none';
            selectedKegiatanId = null;
        }
    });
}

// Utility Functions

// Show Alert Message
function showAlert(message, type = 'info') {
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.innerHTML = `
        <span>${message}</span>
        <button class="alert-close" onclick="this.parentElement.remove()">×</button>
    `;
    
    alertContainer.appendChild(alert);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (alert.parentElement) {
            alert.remove();
        }
    }, 5000);
}

// Make showKegiatanDetail globally accessible
window.showKegiatanDetail = showKegiatanDetail;

// Handle page visibility change untuk security
document.addEventListener('visibilitychange', function() {
    if (!document.hidden && !currentUser) {
        console.log('Page visible but no user, redirecting to auth');
        window.location.href = 'index.html';
    }
});

// Handle browser back/forward buttons untuk security
window.addEventListener('popstate', function() {
    if (!currentUser) {
        console.log('Navigation detected, re-checking auth...');
        window.location.href = 'index.html';
    }
});