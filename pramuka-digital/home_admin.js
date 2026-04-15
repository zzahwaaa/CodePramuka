// ======================================
// HOME_ADMIN.JS - Pramuka Digital
// Dashboard Admin
// ======================================

// Import Firebase modules
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import { 
    getAuth, 
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js";
import { 
    getFirestore,
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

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

// Global Variables
let currentUser = null;
let currentUserData = null;

// ======================================
// AUTH STATE HANDLER
// ======================================
onAuthStateChanged(auth, async (user) => {
    if (user) {
        currentUser = user;
        await checkAdminAccess();
    } else {
        // Not logged in, redirect to index
        window.location.href = 'index.html';
    }
});

// ======================================
// CHECK ADMIN ACCESS
// ======================================
async function checkAdminAccess() {
    try {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        
        if (userDoc.exists()) {
            currentUserData = userDoc.data();
            
            // Check if user is admin
            if (currentUserData.role !== 'admin') {
                // Not admin, redirect to anggota dashboard
                window.location.href = 'home_anggota.html';
                return;
            }
            
            // Is admin, initialize dashboard
            initializeDashboard();
            
        } else {
            // User document not found
            console.error('User document not found');
            await signOut(auth);
            window.location.href = 'index.html';
        }
        
    } catch (error) {
        console.error('Error checking admin access:', error);
        showAlert('Gagal memuat data pengguna', 'error');
        document.getElementById('loadingScreen').style.display = 'none';
    }
}

// ======================================
// INITIALIZE DASHBOARD
// ======================================
function initializeDashboard() {
    try {
        // Update user info
        document.getElementById('welcomeMessage').textContent = `Selamat datang, ${currentUserData.nama || 'Administrator'}!`;
        
        // Hide loading screen
        document.getElementById('loadingScreen').style.display = 'none';
        document.getElementById('mainContent').style.display = 'block';
        
        // Setup event listeners
        setupEventListeners();
        
    } catch (error) {
        console.error('Error initializing dashboard:', error);
        showAlert('Gagal memuat dashboard', 'error');
    }
}

// ======================================
// SETUP EVENT LISTENERS
// ======================================
function setupEventListeners() {
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
}

// ======================================
// HANDLE LOGOUT
// ======================================
async function handleLogout() {
    try {
        const confirmLogout = confirm('Apakah Anda yakin ingin keluar?');
        
        if (confirmLogout) {
            await signOut(auth);
            window.location.href = 'index.html';
        }
        
    } catch (error) {
        console.error('Error logging out:', error);
        showAlert('Gagal logout', 'error');
    }
}

// ======================================
// UTILITY FUNCTIONS
// ======================================
function showAlert(message, type = 'info') {
    const alertContainer = document.getElementById('alertContainer');
    if (!alertContainer) return;
    
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.innerHTML = `<span class="message-text">${message}</span>`;
    alertContainer.appendChild(alert);
    
    setTimeout(() => {
        alert.remove();
    }, 3000);
}