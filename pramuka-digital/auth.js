import { initializeApp } from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js';
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword,
    sendEmailVerification,
    onAuthStateChanged,
    signOut
} from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js';
import { 
    getFirestore, 
    doc, 
    setDoc, 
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

const loginToggle = document.getElementById('loginToggle');
const registerToggle = document.getElementById('registerToggle');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const loginFormElement = document.getElementById('loginFormElement');
const registerFormElement = document.getElementById('registerFormElement');
const loadingIndicator = document.getElementById('loadingIndicator');
const alertContainer = document.getElementById('alertContainer');
const emailVerificationSection = document.getElementById('emailVerificationSection');
const resendVerificationBtn = document.getElementById('resendVerificationBtn');

let currentUser = null;
let isLoggingIn = false;

document.addEventListener('DOMContentLoaded', function() {
    initializeAuth();
});

function initializeAuth() {
    onAuthStateChanged(auth, (user) => {
        currentUser = user;
        if (isLoggingIn) return;
        if (user && !user.emailVerified) {
            showEmailVerificationSection(true);
            showAlert('Silakan verifikasi email Anda terlebih dahulu.', 'warning');
        } else if (!user) {
            showEmailVerificationSection(false);
        }
    });

    setupEventListeners();
}

function setupEventListeners() {
    loginToggle.addEventListener('click', () => {
        showLoginForm();
    });

    registerToggle.addEventListener('click', () => {
        showRegisterForm();
    });

    loginFormElement.addEventListener('submit', handleLogin);
    registerFormElement.addEventListener('submit', handleRegister);
    resendVerificationBtn.addEventListener('click', handleResendVerification);
}

function showLoginForm() {
    loginForm.style.display = 'block';
    registerForm.style.display = 'none';
    loginToggle.classList.add('active');
    registerToggle.classList.remove('active');
    clearAlerts();
}

function showRegisterForm() {
    loginForm.style.display = 'none';
    registerForm.style.display = 'block';
    loginToggle.classList.remove('active');
    registerToggle.classList.add('active');
    clearAlerts();
}

function showEmailVerificationSection(show) {
    emailVerificationSection.style.display = show ? 'block' : 'none';
}

async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    if (!email || !password) {
        showAlert('Email dan password harus diisi!', 'error');
        return;
    }

    isLoggingIn = true;
    showLoading(true);
    
    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        console.log('Login successful:', user.email);

        if (!user.emailVerified) {
            showAlert('Email belum diverifikasi. Silakan cek email Anda.', 'warning');
            showEmailVerificationSection(true);
            isLoggingIn = false;
            showLoading(false);
            return;
        }

        const userDoc = await getDoc(doc(db, 'users', user.uid));
        
        if (!userDoc.exists()) {
            showAlert('Data pengguna tidak ditemukan. Silakan hubungi admin.', 'error');
            await signOut(auth);
            isLoggingIn = false;
            showLoading(false);
            return;
        }

        const userData = userDoc.data();
        const userRole = userData.role;

        console.log('User role:', userRole);

        showAlert('Login berhasil!', 'success');
        setTimeout(() => {
            if (userRole === 'admin') {
                window.location.href = 'home_admin.html';
            } else if (userRole === 'anggota') {
                window.location.href = 'home_anggota.html';
            } else {
                showAlert('Role tidak dikenali. Silakan hubungi admin.', 'error');
                signOut(auth);
                isLoggingIn = false;
            }
        }, 1500);
        
    } catch (error) {
        console.error('Login error:', error);
        handleAuthError(error);
        isLoggingIn = false;
    } finally {
        showLoading(false);
    }
}
r
async function handleRegister(e) {
    e.preventDefault();
    
    const nama = document.getElementById('registerNama').value.trim();
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const role = document.getElementById('registerRole').value;

    if (!nama || !email || !password || !role) {
        showAlert('Semua field harus diisi!', 'error');
        return;
    }

    if (password.length < 6) {
        showAlert('Password minimal 6 karakter!', 'error');
        return;
    }

    showLoading(true);
    
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        
        console.log('Account created:', user.email);

        await sendEmailVerification(user);
        console.log('Verification email sent');

        const userData = {
            nama: nama,
            email: email,
            role: role,
            createdAt: new Date().toISOString(),
            emailVerified: false
        };

        await setDoc(doc(db, 'users', user.uid), userData);
        console.log('User data saved to Firestore');

        showAlert('Akun berhasil dibuat! Email verifikasi telah dikirim. Silakan cek email Anda.', 'success');
        
        registerFormElement.reset();
        showLoginForm();
        showEmailVerificationSection(true);

    } catch (error) {
        console.error('Registration error:', error);
        handleAuthError(error);
    } finally {
        showLoading(false);
    }
}

async function handleResendVerification() {
    if (!currentUser) {
        showAlert('Tidak ada user yang login!', 'error');
        return;
    }

    showLoading(true);
    
    try {
        await sendEmailVerification(currentUser);
        showAlert('Email verifikasi telah dikirim ulang. Silakan cek email Anda.', 'success');
    } catch (error) {
        console.error('Resend verification error:', error);
        handleAuthError(error);
    } finally {
        showLoading(false);
    }
}

function handleAuthError(error) {
    let message = 'Terjadi kesalahan. Silakan coba lagi.';
    
    switch (error.code) {
        case 'auth/email-already-in-use':
            message = 'Email sudah digunakan oleh akun lain.';
            break;
        case 'auth/weak-password':
            message = 'Password terlalu lemah. Gunakan minimal 6 karakter.';
            break;
        case 'auth/invalid-email':
            message = 'Format email tidak valid.';
            break;
        case 'auth/user-not-found':
            message = 'Email tidak ditemukan. Silakan daftar terlebih dahulu.';
            break;
        case 'auth/wrong-password':
            message = 'Password salah. Silakan coba lagi.';
            break;
        case 'auth/invalid-credential':
            message = 'Email atau password salah.';
            break;
        case 'auth/too-many-requests':
            message = 'Terlalu banyak percobaan. Silakan coba lagi nanti.';
            break;
        case 'auth/network-request-failed':
            message = 'Koneksi internet bermasalah. Silakan coba lagi.';
            break;
        default:
            message = `Error: ${error.message}`;
    }
    
    showAlert(message, 'error');
}

function showLoading(show) {
    loadingIndicator.style.display = show ? 'flex' : 'none';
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

function clearAlerts() {
    alertContainer.innerHTML = '';
}