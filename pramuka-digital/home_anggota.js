import { initializeApp } from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js';
import { 
    getAuth, 
    onAuthStateChanged,
    signOut
} from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js';
import { 
    getFirestore, 
    doc, 
    getDoc 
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
const welcomeMessage = document.getElementById('welcomeMessage');
const userRole = document.getElementById('userRole');
const logoutBtn = document.getElementById('logoutBtn');
const anggotaMenuGrid = document.getElementById('anggotaMenuGrid');
const alertContainer = document.getElementById('alertContainer');

let currentUser = null;
let userData = null;

document.addEventListener('DOMContentLoaded', function() {
    initializeAnggotaDashboard();
});

function initializeAnggotaDashboard() {
    console.log('Initializing Anggota Dashboard...');
    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            showAlert('Anda harus login terlebih dahulu!', 'error');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1500);
            return;
        }
        if (!user.emailVerified) {
            showAlert('Email belum diverifikasi. Silakan verifikasi terlebih dahulu.', 'warning');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 2000);
            return;
        }

        currentUser = user;
        console.log('User authenticated:', user.email);

        try {
            await loadAndValidateUserData();
            setupAnggotaDashboard();
            setupEventListeners();
            
        } catch (error) {
            console.error('Error initializing anggota dashboard:', error);
            showAlert('Error loading anggota dashboard. Please try again.', 'error');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 3000);
        }
    });
}

async function loadAndValidateUserData() {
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

    if (userData.role !== 'anggota') {
        console.log('Access denied: User role is not anggota');
        showAlert('Akses ditolak! Anda bukan anggota.', 'error');
        setTimeout(() => {
            if (userData.role === 'admin') {
                window.location.href = 'home_admin.html';
            } else {
                window.location.href = 'index.html';
            }
        }, 2000);
        throw new Error('Access denied: Invalid role');
    }
}

function setupAnggotaDashboard() {
    if (!userData) {
        showAlert('User data tidak ditemukan', 'error');
        return;
    }

    console.log('Setting up anggota dashboard for:', userData.nama);
    welcomeMessage.textContent = `Selamat datang, ${userData.nama}!`;
    userRole.textContent = 'Anggota';
    userRole.className = 'user-badge role-anggota';
    loadingScreen.style.display = 'none';
    mainContent.style.display = 'block';
    mainContent.classList.add('fade-in');
    console.log('Anggota dashboard setup completed');
}

function setupEventListeners() {
    logoutBtn.addEventListener('click', handleLogout);

    const anggotaMenuCards = document.querySelectorAll('.anggota-menu-card');
    anggotaMenuCards.forEach(card => {
        card.addEventListener('click', () => {
            const page = card.dataset.page;
            handleAnggotaMenuClick(page);
        });
    });

    addHoverEffects();
}

function handleAnggotaMenuClick(page) {
    console.log('Anggota menu clicked:', page);
}

async function handleLogout() {
    try {
        if (!confirm('Apakah Anda yakin ingin keluar?')) {
            return;
        }

        showAlert('Logging out...', 'info');
        await signOut(auth);
        showAlert('Berhasil logout', 'success');
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);
        
    } catch (error) {
        console.error('Logout error:', error);
        showAlert('Error saat logout. Silakan coba lagi.', 'error');
    }
}

function addHoverEffects() {
    const anggotaMenuCards = document.querySelectorAll('.anggota-menu-card');
    anggotaMenuCards.forEach(card => {
        card.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-8px) scale(1.02)';
            this.style.boxShadow = '0 20px 40px rgba(0, 0, 0, 0.15)';
        });
        card.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0) scale(1)';
            this.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.1)';
        });
    });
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

document.addEventListener('visibilitychange', function() {
    if (!document.hidden && !currentUser) {
        window.location.href = 'index.html';
    }
});

window.addEventListener('popstate', function() {
    if (!currentUser || (userData && userData.role !== 'anggota')) {
        window.location.href = 'index.html';
    }
});