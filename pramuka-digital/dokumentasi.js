import { initializeApp } from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/9.22.0/firebase-auth.js';
import {
    getFirestore, doc, getDoc, collection, addDoc, deleteDoc,
    query, orderBy, getDocs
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
const userName = document.getElementById('userName');
const userRole = document.getElementById('userRole');
const adminPanel = document.getElementById('adminPanel');
const dokumentasiForm = document.getElementById('dokumentasiForm');
const judulDokumentasi = document.getElementById('judulDokumentasi');
const tanggalDokumentasi = document.getElementById('tanggalDokumentasi');
const deskripsiDokumentasi = document.getElementById('deskripsiDokumentasi');
const linkDokumentasi = document.getElementById('linkDokumentasi');
const resetFormBtn = document.getElementById('resetFormBtn');
const listTitle = document.getElementById('listTitle');
const filterBulan = document.getElementById('filterBulan');
const sortBy = document.getElementById('sortBy');
const dokumentasiGrid = document.getElementById('dokumentasiGrid');
const totalDokumentasi = document.getElementById('totalDokumentasi');
const totalDokumen = document.getElementById('totalDokumen');
const bulanIniCount = document.getElementById('bulanIniCount');
const lastUpdate = document.getElementById('lastUpdate');
const detailModal = document.getElementById('detailModal');
const detailJudul = document.getElementById('detailJudul');
const detailTanggal = document.getElementById('detailTanggal');
const detailTipe = document.getElementById('detailTipe');
const detailDeskripsi = document.getElementById('detailDeskripsi');
const detailLink = document.getElementById('detailLink');
const adminActions = document.getElementById('adminActions');
const deleteDokumentasiBtn = document.getElementById('deleteDokumentasiBtn');
const deleteModal = document.getElementById('deleteModal');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
const previewModal = document.getElementById('previewModal');
const previewTitle = document.getElementById('previewTitle');
const previewContainer = document.getElementById('previewContainer');
const openOriginalBtn = document.getElementById('openOriginalBtn');
const closePreviewBtn = document.getElementById('closePreviewBtn');
const alertContainer = document.getElementById('alertContainer');
let currentUser = null;
let userData = null;
let allDokumentasi = [];
let selectedDokumentasiId = null;
document.addEventListener('DOMContentLoaded', () => {
    console.log('Initializing Dokumentasi page...');
    initializeDokumentasi();
});
async function initializeDokumentasi() {
    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            showAlert('Anda harus login terlebih dahulu!', 'error');
            setTimeout(() => window.location.href = 'index.html', 1500);
            return;
        }
        if (!user.emailVerified) {
            showAlert('Email belum diverifikasi. Silakan verifikasi terlebih dahulu.', 'warning');
            setTimeout(() => window.location.href = 'index.html', 2000);
            return;
        }
        currentUser = user;
        await loadUserData();
        setupDokumentasiPage();
        setupEventListeners();
        await loadAllDokumentasi();
    });
}
async function loadUserData() {
    const userDocRef = doc(db, 'users', currentUser.uid);
    const userDoc = await getDoc(userDocRef);
    if (!userDoc.exists()) throw new Error('User data not found');
    userData = userDoc.data();
}
function setupDokumentasiPage() {
    userName.textContent = userData.nama;
    userRole.textContent = userData.role === 'admin' ? 'Administrator' : 'Anggota';
    userRole.className = `user-badge role-${userData.role}`;
    if (tanggalDokumentasi) tanggalDokumentasi.value = new Date().toISOString().split('T')[0];
    if (userData.role === 'admin') {
        adminPanel.style.display = 'block';
        listTitle.textContent = 'Kelola Dokumentasi';
    } else {
        adminPanel.style.display = 'none';
        listTitle.textContent = 'Daftar Dokumentasi';
    }
    loadingScreen.style.display = 'none';
    mainContent.style.display = 'block';
    mainContent.classList.add('fade-in');
}
async function loadAllDokumentasi() {
    const dokumentasiRef = collection(db, 'dokumentasi');
    const dokumentasiQuery = query(dokumentasiRef, orderBy('tanggal', 'desc'));
    const querySnapshot = await getDocs(dokumentasiQuery);
    allDokumentasi = [];
    querySnapshot.forEach((doc) => allDokumentasi.push({ id: doc.id, ...doc.data() }));
    updateSummaryStats();
    generateFilterOptions();
    renderDokumentasiGrid();
}
function updateSummaryStats() {
    const total = allDokumentasi.length;
    const currentMonth = new Date().toISOString().substr(0, 7);
    let bulanIni = 0, latestDate = null;

    allDokumentasi.forEach(d => {
        if (d.tanggal.startsWith(currentMonth)) bulanIni++;
        if (!latestDate || d.tanggal > latestDate) latestDate = d.tanggal;
    });

    totalDokumentasi.textContent = `Total: ${total} dokumentasi`;
    totalDokumen.textContent = total;
    bulanIniCount.textContent = bulanIni;
    lastUpdate.textContent = latestDate ? new Date(latestDate).toLocaleDateString('id-ID', { day:'numeric', month:'short' }) : '-';
}
function generateFilterOptions() {
    if (!filterBulan || allDokumentasi.length === 0) return;
    const months = new Set();
    allDokumentasi.forEach(d => {
        const date = new Date(d.tanggal);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
        const monthLabel = date.toLocaleDateString('id-ID', { year:'numeric', month:'long' });
        months.add(`${monthKey}|${monthLabel}`);
    });
    filterBulan.innerHTML = '<option value="all">Semua Bulan</option>';
    Array.from(months).sort((a,b)=>b.split('|')[0].localeCompare(a.split('|')[0]))
        .forEach(m => {
            const [key,label] = m.split('|');
            const opt = document.createElement('option');
            opt.value = key; opt.textContent = label;
            filterBulan.appendChild(opt);
        });
}
function renderDokumentasiGrid() {
    if (!dokumentasiGrid) return;
    dokumentasiGrid.innerHTML = '';
    let filtered = [...allDokumentasi];
    const selectedMonth = filterBulan.value;
    if (selectedMonth !== 'all') filtered = filtered.filter(d => d.tanggal.startsWith(selectedMonth));
    switch(sortBy.value){
        case 'newest': filtered.sort((a,b)=>b.tanggal.localeCompare(a.tanggal)); break;
        case 'oldest': filtered.sort((a,b)=>a.tanggal.localeCompare(b.tanggal)); break;
        case 'title': filtered.sort((a,b)=>a.judul.localeCompare(b.judul)); break;
    }
    if (filtered.length===0){ dokumentasiGrid.innerHTML='<div class="no-data">Tidak ada dokumentasi ditemukan</div>'; return; }
    filtered.forEach(d => {
        const card = document.createElement('div');
        card.className='dokumentasi-card';
        card.dataset.id=d.id;
        const dateFmt = new Date(d.tanggal).toLocaleDateString('id-ID',{weekday:'short', year:'numeric', month:'short', day:'numeric'});
        const linkType = detectLinkType(d.link);
        const shortDesc = d.deskripsi.length>80 ? d.deskripsi.substring(0,80)+'...' : d.deskripsi;
        card.innerHTML=`
            <div class="dokumentasi-header">
                <div class="link-type-indicator ${linkType.class}">
                    <i class="fas ${linkType.icon}"></i>
                </div>
                <h3 class="dokumentasi-title">${d.judul}</h3>
            </div>
            <div class="dokumentasi-date">
                <i class="fas fa-calendar"></i> ${dateFmt}
            </div>
            <div class="dokumentasi-description">${shortDesc}</div>
            <div class="dokumentasi-actions">
                <button class="btn-detail" onclick="showDokumentasiDetail('${d.id}')"><i class="fas fa-eye"></i> Detail</button>
                <a href="${d.link}" target="_blank" class="btn-access" title="Akses ${linkType.name}">
                    <i class="fas fa-external-link-alt"></i> Akses
                </a>
                ${linkType.preview ? `<button class="btn-preview" onclick="showPreview('${d.id}')" title="Preview"><i class="fas fa-search"></i></button>` : ''}
            </div>
        `;
        card.addEventListener('click', e=>{
            if(!e.target.closest('.dokumentasi-actions')) showDokumentasiDetail(d.id);
        });

        dokumentasiGrid.appendChild(card);
    });
}
function detectLinkType(link){
    const url=link.toLowerCase();
    if(url.includes('drive.google.com')||url.includes('docs.google.com')) return {class:'google-drive', icon:'fa-google-drive', name:'Google Drive', preview:false};
    if(url.includes('youtube.com')||url.includes('youtu.be')) return {class:'video', icon:'fa-youtube', name:'YouTube Video', preview:false};
    if(url.match(/\.(jpg|jpeg|png|gif|webp)$/i)) return {class:'image', icon:'fa-image', name:'Gambar', preview:true};
    if(url.match(/\.(pdf)$/i)) return {class:'pdf', icon:'fa-file-pdf', name:'PDF', preview:false};
    return {class:'other', icon:'fa-link', name:'Link', preview:false};
}
function showDokumentasiDetail(id){
    const d=allDokumentasi.find(x=>x.id===id);
    if(!d){ showAlert('Dokumentasi tidak ditemukan','error'); return; }
    selectedDokumentasiId=id;
    detailJudul.textContent=d.judul;
    detailTanggal.textContent=new Date(d.tanggal).toLocaleDateString('id-ID',{weekday:'long', year:'numeric', month:'long', day:'numeric'});
    const lt=detectLinkType(d.link);
    detailTipe.innerHTML=`<i class="fas ${lt.icon}"></i> ${lt.name}`;
    detailDeskripsi.textContent=d.deskripsi;
    detailLink.href=d.link; detailLink.innerHTML=`<i class="fas fa-external-link-alt"></i> Akses ${lt.name}`;
    adminActions.style.display=userData.role==='admin'?'flex':'none';
    detailModal.style.display='flex';
}
function showPreview(id){
    const d=allDokumentasi.find(x=>x.id===id);
    if(!d){ showAlert('Dokumentasi tidak ditemukan','error'); return; }
    const lt=detectLinkType(d.link);
    if(!lt.preview){ showAlert('Preview tidak tersedia untuk tipe ini','warning'); return; }

    previewTitle.textContent=d.judul;
    previewContainer.innerHTML=`<img src="${d.link}" alt="${d.judul}" class="preview-image" />`;
    openOriginalBtn.href=d.link; openOriginalBtn.target='_blank';
    previewModal.style.display='flex';
}
closePreviewBtn.addEventListener('click', ()=>{
    previewModal.style.display='none';
    previewContainer.innerHTML='';
});
deleteDokumentasiBtn.addEventListener('click', ()=>{
    deleteModal.style.display='flex';
});
cancelDeleteBtn.addEventListener('click', ()=>deleteModal.style.display='none');
confirmDeleteBtn.addEventListener('click', async ()=>{
    if(!selectedDokumentasiId) return;
    try{
        await deleteDoc(doc(db,'dokumentasi',selectedDokumentasiId));
        showAlert('Dokumentasi berhasil dihapus','success');
        deleteModal.style.display='none';
        detailModal.style.display='none';
        await loadAllDokumentasi();
    }catch(err){
        showAlert('Gagal menghapus dokumentasi','error');
    }
});
function showAlert(message,type='info',duration=3000){
    if(!alertContainer) return;
    const alertEl=document.createElement('div');
    alertEl.className=`alert alert-${type}`;
    alertEl.textContent=message;
    alertContainer.appendChild(alertEl);
    setTimeout(()=>alertEl.remove(),duration);
}
function setupEventListeners(){
    filterBulan.addEventListener('change', renderDokumentasiGrid);
    sortBy.addEventListener('change', renderDokumentasiGrid);

    if(resetFormBtn && dokumentasiForm){
        resetFormBtn.addEventListener('click', e=>{
            e.preventDefault();
            dokumentasiForm.reset();
        });
    }
}