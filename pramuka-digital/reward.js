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
    deleteDoc,
    doc,
    query,
    where,
    orderBy,
    Timestamp,
    getDoc,
    updateDoc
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
let deleteRewardId = null;
let allRewards = [];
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
            const userData = userDoc.data();
            currentUserRole = userData.role;
            document.getElementById('userName').textContent = userData.nama || currentUser.email;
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
        await loadUsers();
        if (currentUserRole === 'admin') {
            document.getElementById('adminPanel').style.display = 'block';
            document.getElementById('headerSubtitle').textContent = 'Kelola reward & prestasi anggota';
            await loadAllRewards();
            populateAnggotaDropdown();
        } else {
            document.getElementById('anggotaPanel').style.display = 'block';
            document.getElementById('headerSubtitle').textContent = 'Lihat prestasi & poin Anda';
            await loadPersonalRewards();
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
            allUsers.push({
                uid: doc.id,
                ...doc.data()
            });
        });
    } catch (error) {
        console.error('Error loading users:', error);
    }
}
function populateAnggotaDropdown() {
    const anggotaSelect = document.getElementById('anggotaSelect');
    const filterAnggota = document.getElementById('filterAnggota');
    anggotaSelect.innerHTML = '<option value="">Pilih Anggota</option>';
    filterAnggota.innerHTML = '<option value="all">Semua Anggota</option>';
    allUsers.filter(u => u.role === 'anggota').forEach(user => {
        const option1 = document.createElement('option');
        option1.value = user.uid;
        option1.textContent = user.nama;
        anggotaSelect.appendChild(option1);        
        const option2 = document.createElement('option');
        option2.value = user.uid;
        option2.textContent = user.nama;
        filterAnggota.appendChild(option2);
    });
}
async function autoCalculatePoinKeaktifan() {
    try {
        showLoadingModal('Menghitung poin keaktifan...');
        const absensiSnapshot = await getDocs(collection(db, 'absensi'));
        const absensiData = {};
        absensiSnapshot.forEach(doc => {
            const data = doc.data();
            if (data.kehadiran && Array.isArray(data.kehadiran)) {
                data.kehadiran.forEach(item => {
                    if (!absensiData[item.uid]) {
                        absensiData[item.uid] = { hadir: 0, total: 0 };
                    }
                    absensiData[item.uid].total++;
                    if (item.status === 'hadir') {
                        absensiData[item.uid].hadir++;
                    }
                });
            }
        });
        
        let rewardCount = 0;
        for (const [uid, stats] of Object.entries(absensiData)) {
            if (stats.total === 0) continue;
            
            const persentase = (stats.hadir / stats.total) * 100;
            let poin = 0;
            if (persentase >= 90) poin = 20;
            else if (persentase >= 75) poin = 15;
            else if (persentase >= 60) poin = 10;
            else if (persentase >= 50) poin = 5;            
            if (poin > 0) {
                const user = allUsers.find(u => u.uid === uid);
                if (user && user.role === 'anggota') {
                    const now = new Date();
                    const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
                    
                    const existingQuery = query(
                        collection(db, 'reward'),
                        where('uid', '==', uid),
                        where('jenis', '==', 'Poin Keaktifan')
                    );
                    const existing = await getDocs(existingQuery);
                    let hasThisMonth = false;
                    existing.forEach(doc => {
                        const data = doc.data();
                        if (data.tanggal && data.tanggal.startsWith(thisMonth)) {
                            hasThisMonth = true;
                        }
                    });
                    if (!hasThisMonth) {
                        await addDoc(collection(db, 'reward'), {
                            uid: uid,
                            nama: user.nama,
                            jenis: 'Poin Keaktifan',
                            keterangan: `Persentase kehadiran: ${persentase.toFixed(1)}% (${stats.hadir}/${stats.total})`,
                            poin: poin,
                            tanggal: now.toISOString().split('T')[0],
                            createdAt: Timestamp.now()
                        });
                        rewardCount++;
                    }
                }
            }
        }        
        hideLoadingModal();        
        if (rewardCount > 0) {
            showAlert(`Berhasil menambahkan ${rewardCount} poin keaktifan`, 'success');
            await loadAllRewards();
        } else {
            showAlert('Tidak ada poin baru yang ditambahkan (sudah diproses bulan ini)', 'info');
        }       
    } catch (error) {
        console.error('Error calculating poin keaktifan:', error);
        hideLoadingModal();
        showAlert('Gagal menghitung poin keaktifan', 'error');
    }
}
async function addRewardManual(e) {
    e.preventDefault();    
    try {
        showLoadingModal('Menambahkan reward...');        
        const uid = document.getElementById('anggotaSelect').value;
        const jenis = document.getElementById('jenisReward').value;
        const poin = parseInt(document.getElementById('poinReward').value);
        const tanggal = document.getElementById('tanggalReward').value;
        const keterangan = document.getElementById('keteranganReward').value;
        const user = allUsers.find(u => u.uid === uid);        
        await addDoc(collection(db, 'reward'), {
            uid: uid,
            nama: user.nama,
            jenis: jenis,
            keterangan: keterangan,
            poin: poin,
            tanggal: tanggal,
            createdAt: Timestamp.now()
        });        
        hideLoadingModal();
        showAlert('Reward berhasil ditambahkan', 'success');
        document.getElementById('rewardForm').reset();
        await loadAllRewards();       
    } catch (error) {
        console.error('Error adding reward:', error);
        hideLoadingModal();
        showAlert('Gagal menambahkan reward', 'error');
    }
}
async function loadAllRewards() {
    try {
        const rewardsSnapshot = await getDocs(collection(db, 'reward'));
        allRewards = [];
        rewardsSnapshot.forEach(doc => {
            allRewards.push({
                id: doc.id,
                ...doc.data()
            });
        });
        allRewards.sort((a, b) => {
            const dateA = new Date(a.tanggal || 0);
            const dateB = new Date(b.tanggal || 0);
            return dateB - dateA; 
        });
        displayRewards();
        displayTopPerformers();  
    } catch (error) {
        console.error('Error loading rewards:', error);
        showAlert('Gagal memuat data reward', 'error');
    }
}
function displayRewards() {
    const tbody = document.getElementById('rewardTableBody');
    tbody.innerHTML = '';
    const filterAnggotaVal = document.getElementById('filterAnggota').value;
    const filterJenisVal = document.getElementById('filterJenis').value;
    let filteredRewards = allRewards;
    if (filterAnggotaVal !== 'all') {
        filteredRewards = filteredRewards.filter(r => r.uid === filterAnggotaVal);
    }
    if (filterJenisVal !== 'all') {
        filteredRewards = filteredRewards.filter(r => r.jenis === filterJenisVal);
    }
    if (filteredRewards.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 2rem; color: #999;">Tidak ada data reward</td></tr>';
        return;
    }   
    filteredRewards.forEach(reward => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${formatDate(reward.tanggal)}</td>
            <td><strong>${reward.nama}</strong></td>
            <td><span class="jenis-badge ${reward.jenis.toLowerCase().replace(/\s+/g, '-')}">${reward.jenis}</span></td>
            <td><span class="poin-value">+${reward.poin}</span></td>
            <td>${reward.keterangan}</td>
            <td>
                <button class="action-btn delete" onclick="confirmDelete('${reward.id}')" title="Hapus">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}
function displayTopPerformers() {
    const grid = document.getElementById('topPerformersGrid');
    grid.innerHTML = '';
    const poinPerAnggota = {};
    allRewards.forEach(reward => {
        if (!poinPerAnggota[reward.uid]) {
            poinPerAnggota[reward.uid] = {
                nama: reward.nama,
                totalPoin: 0,
                jumlahReward: 0
            };
        }
        poinPerAnggota[reward.uid].totalPoin += reward.poin;
        poinPerAnggota[reward.uid].jumlahReward++;
    });
    const topPerformers = Object.entries(poinPerAnggota)
        .map(([uid, data]) => ({ uid, ...data }))
        .sort((a, b) => b.totalPoin - a.totalPoin)
        .slice(0, 5); 
    if (topPerformers.length === 0) {
        grid.innerHTML = '<p style="text-align: center; color: #999; grid-column: 1/-1;">Belum ada data</p>';
        return;
    }
    topPerformers.forEach((performer, index) => {
        const card = document.createElement('div');
        card.className = 'performer-card';
        let medalIcon = '';
        if (index === 0) medalIcon = '<i class="fas fa-medal" style="color: #FFD700;"></i>';
        else if (index === 1) medalIcon = '<i class="fas fa-medal" style="color: #C0C0C0;"></i>';
        else if (index === 2) medalIcon = '<i class="fas fa-medal" style="color: #CD7F32;"></i>';
        card.innerHTML = `
            <div class="performer-rank">#${index + 1} ${medalIcon}</div>
            <div class="performer-name">${performer.nama}</div>
            <div class="performer-poin">${performer.totalPoin} Poin</div>
            <div class="performer-count">${performer.jumlahReward} Reward</div>
        `;
        grid.appendChild(card);
    });
}
async function loadPersonalRewards() {
    try {
        const rewardsQuery = query(
            collection(db, 'reward'),
            where('uid', '==', currentUser.uid)
        );
        const rewardsSnapshot = await getDocs(rewardsQuery);
        const personalRewards = [];
        let totalPoin = 0;
        let poinKeaktifan = 0;
        let poinPrestasi = 0;
        rewardsSnapshot.forEach(doc => {
            const data = { id: doc.id, ...doc.data() };
            personalRewards.push(data);
            totalPoin += data.poin;
            if (data.jenis === 'Poin Keaktifan') {
                poinKeaktifan += data.poin;
            } else {
                poinPrestasi += data.poin;
            }
        });
        personalRewards.sort((a, b) => {
            const dateA = new Date(a.tanggal || 0);
            const dateB = new Date(b.tanggal || 0);
            return dateB - dateA;
        });
        document.getElementById('totalPoinAnggota').textContent = totalPoin;
        document.getElementById('totalRewardCount').textContent = personalRewards.length;
        document.getElementById('poinKeaktifan').textContent = poinKeaktifan;
        document.getElementById('poinPrestasi').textContent = poinPrestasi;
        await calculateRanking(totalPoin);
        displayPersonalRewards(personalRewards);
    } catch (error) {
        console.error('Error loading personal rewards:', error);
        showAlert('Gagal memuat data reward', 'error');
    }
}
async function calculateRanking(myTotalPoin) {
    try {
        const allRewardsSnapshot = await getDocs(collection(db, 'reward'));
        const poinPerAnggota = {};
        allRewardsSnapshot.forEach(doc => {
            const data = doc.data();
            if (!poinPerAnggota[data.uid]) {
                poinPerAnggota[data.uid] = 0;
            }
            poinPerAnggota[data.uid] += data.poin;
        });
        const rankings = Object.values(poinPerAnggota).sort((a, b) => b - a);
        const myRank = rankings.indexOf(myTotalPoin) + 1;
        document.getElementById('rankingAnggota').textContent = `Ranking: #${myRank} dari ${rankings.length} anggota`;
    } catch (error) {
        console.error('Error calculating ranking:', error);
    }
}
function displayPersonalRewards(rewards) {
    const list = document.getElementById('personalRewardsList');
    list.innerHTML = '';
    
    if (rewards.length === 0) {
        list.innerHTML = `
            <div class="empty-reward-state">
                <i class="fas fa-trophy"></i>
                <h3>Belum Ada Reward</h3>
                <p>Tingkatkan keaktifan Anda untuk mendapatkan reward!</p>
            </div>
        `;
        return;
    }
    rewards.forEach(reward => {
        const card = document.createElement('div');
        card.className = 'reward-item';
        card.innerHTML = `
            <div class="reward-item-header">
                <div class="reward-icon">
                    <i class="fas fa-award"></i>
                </div>
                <div class="reward-info">
                    <h4>${reward.jenis}</h4>
                    <p class="reward-date">${formatDate(reward.tanggal)}</p>
                </div>
                <div class="reward-poin">+${reward.poin}</div>
            </div>
            <div class="reward-item-body">
                <p>${reward.keterangan}</p>
            </div>
        `;
        list.appendChild(card);
    });
}
function confirmDelete(rewardId) {
    deleteRewardId = rewardId;
    document.getElementById('deleteModal').style.display = 'flex';
}
async function deleteReward() {
    try {
        showLoadingModal('Menghapus reward...');
        await deleteDoc(doc(db, 'reward', deleteRewardId));
        hideLoadingModal();
        document.getElementById('deleteModal').style.display = 'none';
        showAlert('Reward berhasil dihapus', 'success');
        await loadAllRewards();
    } catch (error) {
        console.error('Error deleting reward:', error);
        hideLoadingModal();
        showAlert('Gagal menghapus reward', 'error');
    }
}
function setupEventListeners() {
    document.getElementById('backBtn').addEventListener('click', () => {
        if (currentUserRole === 'admin') {
            window.location.href = 'home_admin.html';
        } else {
            window.location.href = 'home_anggota.html';
        }
    });
    if (currentUserRole === 'admin') {
        document.getElementById('autoCalculateBtn').addEventListener('click', autoCalculatePoinKeaktifan);
        document.getElementById('rewardForm').addEventListener('submit', addRewardManual);
        document.getElementById('resetFormBtn').addEventListener('click', () => {
            document.getElementById('rewardForm').reset();
        });
        document.getElementById('filterAnggota').addEventListener('change', displayRewards);
        document.getElementById('filterJenis').addEventListener('change', displayRewards);
        document.getElementById('confirmDeleteBtn').addEventListener('click', deleteReward);
        document.getElementById('cancelDeleteBtn').addEventListener('click', () => {
            document.getElementById('deleteModal').style.display = 'none';
        });
    }
    const today = new Date().toISOString().split('T')[0];
    const tanggalInput = document.getElementById('tanggalReward');
    if (tanggalInput) {
        tanggalInput.value = today;
    }
}
function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return date.toLocaleDateString('id-ID', options);
}
function showAlert(message, type = 'info') {
    const alertContainer = document.getElementById('alertContainer');
    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.innerHTML = `
        <span class="message-text">${message}</span>
    `;
    alertContainer.appendChild(alert);
    setTimeout(() => {
        alert.remove();
    }, 3000);
}
function showLoadingModal(message = 'Memproses...') {
    document.getElementById('modalMessage').textContent = message;
    document.getElementById('submitModal').style.display = 'flex';
}
function hideLoadingModal() {
    document.getElementById('submitModal').style.display = 'none';
}
window.confirmDelete = confirmDelete;