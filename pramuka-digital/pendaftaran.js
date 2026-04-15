import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { 
    getAuth, 
    onAuthStateChanged, 
    signOut 
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import { 
    getFirestore, 
    doc, 
    setDoc, 
    getDocs, 
    collection, 
    serverTimestamp,
    getDoc
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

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
let userRole = null;

const loadingScreen = document.getElementById('loadingScreen');
const mainContainer = document.getElementById('mainContainer');
const registrationForm = document.getElementById('registrationForm');
const adminPanel = document.getElementById('adminPanel');
const memberForm = document.getElementById('memberForm');
const pageTitle = document.getElementById('pageTitle');
const userInfo = document.getElementById('userInfo');
const backBtn = document.getElementById('backBtn');
const logoutBtn = document.getElementById('logoutBtn');
const submitBtn = document.getElementById('submitBtn');
const successMessage = document.getElementById('successMessage');
const errorMessage = document.getElementById('errorMessage');

function getFieldValue(obj, field, defaultValue = '-') {
    return obj && obj[field] !== undefined && obj[field] !== null ? obj[field] : defaultValue;
}

document.addEventListener('DOMContentLoaded', () => {
    initializeAuth();
    setupEventListeners();
});

function initializeAuth() {
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            currentUser = user;
            await checkUserRole();
            setupUI();
        } else {
            window.location.href = 'index.html';
        }
    });
}

async function checkUserRole() {
    try {
        const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
        if (userDoc.exists()) {
            userRole = userDoc.data().role;
        } else {
            window.location.href = 'index.html';
        }
    } catch (error) {
        console.error('Error checking user role:', error);
        showError('Error memuat data pengguna');
    }
}

function setupUI() {
    loadingScreen.style.display = 'none';
    mainContainer.style.display = 'block';
    userInfo.textContent = `${currentUser.email} (${userRole})`;    
    if (userRole === 'anggota') {
        setupMemberView();
    } else if (userRole === 'admin') {
        setupAdminView();
    } else {
        redirectToHome();
    }
}

function setupMemberView() {
    pageTitle.textContent = 'Pendaftaran Anggota Pramuka';
    registrationForm.style.display = 'block';
    adminPanel.style.display = 'none';
    checkExistingRegistration();
}

function setupAdminView() {
    pageTitle.textContent = 'Daftar Anggota Pramuka';
    registrationForm.style.display = 'none';
    adminPanel.style.display = 'block';
    loadMembersData();
}

async function checkExistingRegistration() {
    try {
        const memberDoc = await getDoc(doc(db, 'pendaftaran', currentUser.uid));
        if (memberDoc.exists()) {
            const data = memberDoc.data();
            const formCard = document.querySelector('.form-card');
            formCard.innerHTML = `
                <div class="already-registered">
                    <div class="success-icon">✓</div>
                    <h2>Pendaftaran Berhasil</h2>
                    <p>Anda sudah terdaftar sebagai anggota pramuka.</p>
                    <p><strong>Nama:</strong> ${getFieldValue(data, 'namaLengkap', 'Belum diisi')}</p>
                    <p><strong>Tingkatan:</strong> ${getFieldValue(data, 'tingkatan', 'Belum diisi')}</p>
                    <p><strong>Tanggal Daftar:</strong> ${data.createdAt ? formatDate(data.createdAt.toDate()) : 'Tidak tersedia'}</p>
                </div>
            `;
        }
    } catch (error) {
        console.error('Error checking registration:', error);
    }
}

async function loadMembersData() {
    const membersLoading = document.getElementById('membersLoading');
    const noMembers = document.getElementById('noMembers');
    const membersTable = document.getElementById('membersTable');
    const totalMembers = document.getElementById('totalMembers');    
    try {
        membersLoading.style.display = 'block';
        noMembers.style.display = 'none';
        membersTable.style.display = 'none';
        const querySnapshot = await getDocs(collection(db, 'pendaftaran'));
        const members = [];        
        querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            console.log('Member data:', data);            
            members.push({
                id: docSnap.id,
                ...data
            });
        });
        
        membersLoading.style.display = 'none';        
        if (members.length === 0) {
            noMembers.style.display = 'block';
        } else {
            members.sort((a, b) => {
                const dateA = a.createdAt ? a.createdAt.toDate() : new Date(0);
                const dateB = b.createdAt ? b.createdAt.toDate() : new Date(0);
                return dateB - dateA;
            });
            
            displayMembersTable(members);
            membersTable.style.display = 'table';
        }
        
        totalMembers.textContent = members.length;        
    } catch (error) {
        console.error('Error loading members:', error);
        membersLoading.style.display = 'none';
        showError('Error memuat data anggota: ' + error.message);
    }
}

function displayMembersTable(members) {
    const tableBody = document.getElementById('membersTableBody');
    tableBody.innerHTML = '';    
    members.forEach((member, index) => {
        const row = document.createElement('tr');        
        row.innerHTML = `
            <td>${index + 1}</td>
            <td>${getFieldValue(member, 'namaLengkap')}</td>
            <td>${getFieldValue(member, 'namaPanggilan')}</td>
            <td>${getFieldValue(member, 'jenisKelamin')}</td>
            <td>${getFieldValue(member, 'kelas')}</td>
            <td>${getFieldValue(member, 'tingkatan')}</td>
            <td>${getFieldValue(member, 'nomorHp')}</td>
            <td>${member.createdAt ? formatDate(member.createdAt.toDate()) : '-'}</td>
            <td>
                <button class="btn btn-sm btn-outline" onclick="showMemberDetail('${member.id}')">
                    Detail
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

window.showMemberDetail = async function(memberId) {
    try {
        const memberDoc = await getDoc(doc(db, 'pendaftaran', memberId));
        if (memberDoc.exists()) {
            const member = memberDoc.data();
            const modal = document.getElementById('memberModal');
            const modalBody = document.getElementById('memberDetails');            
            modalBody.innerHTML = `
                <div class="member-detail">
                    <div class="detail-row">
                        <span class="label">Nama Lengkap:</span>
                        <span class="value">${getFieldValue(member, 'namaLengkap')}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Nama Panggilan:</span>
                        <span class="value">${getFieldValue(member, 'namaPanggilan')}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Jenis Kelamin:</span>
                        <span class="value">${getFieldValue(member, 'jenisKelamin')}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Tempat, Tanggal Lahir:</span>
                        <span class="value">${getFieldValue(member, 'tempatLahir')}, ${member.tanggalLahir ? formatDate(new Date(member.tanggalLahir)) : '-'}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Alamat:</span>
                        <span class="value">${getFieldValue(member, 'alamat')}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Kelas:</span>
                        <span class="value">${getFieldValue(member, 'kelas')}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Nomor HP:</span>
                        <span class="value">${getFieldValue(member, 'nomorHp')}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Tingkatan:</span>
                        <span class="value">${getFieldValue(member, 'tingkatan')}</span>
                    </div>
                    ${member.hobi ? `
                        <div class="detail-row">
                            <span class="label">Hobi dan Bakat:</span>
                            <span class="value">${member.hobi}</span>
                        </div>
                    ` : ''}
                    <div class="detail-row">
                        <span class="label">Alasan Masuk Pramuka:</span>
                        <span class="value">${getFieldValue(member, 'alasan')}</span>
                    </div>
                    ${member.pesan ? `
                        <div class="detail-row">
                            <span class="label">Pesan dan Kesan:</span>
                            <span class="value">${member.pesan}</span>
                        </div>
                    ` : ''}
                    <div class="detail-row">
                        <span class="label">Tanggal Pendaftaran:</span>
                        <span class="value">${member.createdAt ? formatDate(member.createdAt.toDate()) : '-'}</span>
                    </div>
                </div>
            `; 
            modal.style.display = 'flex';
        }
    } catch (error) {
        console.error('Error loading member detail:', error);
        showError('Error memuat detail anggota');
    }
}

function setupEventListeners() {
    memberForm.addEventListener('submit', handleFormSubmit);
    
    backBtn.addEventListener('click', () => {
        redirectToHome();
    });
    
    logoutBtn.addEventListener('click', handleLogout);
    
    document.querySelector('.modal-close').addEventListener('click', () => {
        document.getElementById('memberModal').style.display = 'none';
    });
    
    document.getElementById('memberModal').addEventListener('click', (e) => {
        if (e.target === document.getElementById('memberModal')) {
            document.getElementById('memberModal').style.display = 'none';
        }
    });
}

async function handleFormSubmit(e) {
    e.preventDefault();    
    const btnText = document.querySelector('.btn-text');
    const btnLoading = document.querySelector('.btn-loading');    
    try {
        btnText.style.display = 'none';
        btnLoading.style.display = 'inline';
        submitBtn.disabled = true;        
        const formData = new FormData(memberForm);
        const memberData = {
            namaLengkap: formData.get('namaLengkap') || '',
            namaPanggilan: formData.get('namaPanggilan') || '',
            jenisKelamin: formData.get('jenisKelamin') || '',
            tempatLahir: formData.get('tempatLahir') || '',
            tanggalLahir: formData.get('tanggalLahir') || '',
            alamat: formData.get('alamat') || '',
            kelas: formData.get('kelas') || '',
            nomorHp: formData.get('nomorHp') || '',
            hobi: formData.get('hobi') || '',
            tingkatan: formData.get('tingkatan') || '',
            alasan: formData.get('alasan') || '',
            pesan: formData.get('pesan') || '',
            userId: currentUser.uid,
            userEmail: currentUser.email,
            createdAt: serverTimestamp(),
            status: 'pending'
        };
        
        console.log('Saving member data:', memberData);
        await setDoc(doc(db, 'pendaftaran', currentUser.uid), memberData);        
        showSuccess('Pendaftaran berhasil! Data Anda telah tersimpan.');        
        memberForm.reset();
        setTimeout(() => {
            checkExistingRegistration();
        }, 2000);        
    } catch (error) {
        console.error('Error submitting form:', error);
        showError('Error menyimpan data: ' + error.message);
    } finally {
        btnText.style.display = 'inline';
        btnLoading.style.display = 'none';
        submitBtn.disabled = false;
    }
}

async function handleLogout() {
    try {
        await signOut(auth);
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Error logging out:', error);
        showError('Error logout');
    }
}

function redirectToHome() {
    if (userRole === 'admin') {
        window.location.href = 'home_admin.html';
    } else if (userRole === 'anggota') {
        window.location.href = 'home_anggota.html';
    } else {
        window.location.href = 'index.html';
    }
}

function showSuccess(message) {
    successMessage.querySelector('.message-text').textContent = message;
    successMessage.style.display = 'block';
    setTimeout(() => {
        successMessage.style.display = 'none';
    }, 5000);
}

function showError(message) {
    errorMessage.querySelector('.message-text').textContent = message;
    errorMessage.style.display = 'block';
    setTimeout(() => {
        errorMessage.style.display = 'none';
    }, 5000);
}

function formatDate(date) {
    try {
        return new Intl.DateTimeFormat('id-ID', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }).format(date);
    } catch (error) {
        console.error('Error formatting date:', error);
        return '-';
    }
}