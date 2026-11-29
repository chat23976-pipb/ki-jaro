// =========================================================================
// KI-JARO CAPAIAN, RISIKO 5x5, CSV IMPORT/EXPORT & ITJEN HANDLERS
// =========================================================================

window.calculateSkorRisiko = window.calculateSkorRisiko || function (prob, damp) {
    const skor = (Number(prob) || 1) * (Number(damp) || 1);
    let kuadran = 'Rendah (Kuadran I)';
    let warna = 'bg-emerald-100 text-emerald-800';
    if (skor >= 15) {
        kuadran = 'Sangat Tinggi (Kuadran IV)';
        warna = 'bg-rose-100 text-rose-800';
    } else if (skor >= 10) {
        kuadran = 'Tinggi (Kuadran III)';
        warna = 'bg-orange-100 text-orange-800';
    } else if (skor >= 5) {
        kuadran = 'Sedang (Kuadran II)';
        warna = 'bg-amber-100 text-amber-800';
    }
    return { skor, kuadran, warna };
};

// =========================================================================
// ITJEN / APIP & VALIDASI PUDIR 2
// =========================================================================
window.openItjenModal = function () {
    if (!requireWriteAccess(['admin', 'direktur'])) return;
    document.getElementById('itjTgl').value = new Date().toISOString().split('T')[0];
    document.getElementById('itjUraian').value = '';
    const modal = document.getElementById('itjenModal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.closeItjenModal = function () {
    const modal = document.getElementById('itjenModal');
    if (modal) {
        modal.classList.remove('flex');
        modal.classList.add('hidden');
    }
};

window.saveItjenItem = async function (e) {
    e.preventDefault();
    if (!requireWriteAccess(['admin', 'direktur'])) return;
    const item = {
        id: 'itj_' + Date.now(),
        tanggal: document.getElementById('itjTgl').value,
        tahun: document.getElementById('itjThn').value,
        uraianTemuan: sanitizeHTML(document.getElementById('itjUraian').value.trim()),
        tindakLanjut: '',
        statusPudir2: 'Menunggu Validasi Pudir 2'
    };
    DB.masukanItjen.push(item);
    await saveToMySQL();
    window.closeItjenModal();
    showToast('Masukan APIP berhasil disimpan!');
    if (typeof renderItjenView === 'function') renderItjenView(document.getElementById('mainContent'));
};

window.openTindakLanjutItjenModal = function (id) {
    if (!requireWriteAccess(['program', 'admin'])) return;
    document.getElementById('tlItjenId').value = id;
    const found = (DB.masukanItjen || []).find(x => String(x.id) === String(id));
    document.getElementById('tlItjUraian').value = found ? found.tindakLanjut || '' : '';
    document.getElementById('tlItjLink').value = found ? found.linkBuktiTl || '' : '';
    const modal = document.getElementById('tindakLanjutItjenModal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.closeTindakLanjutItjenModal = function () {
    const modal = document.getElementById('tindakLanjutItjenModal');
    if (modal) {
        modal.classList.remove('flex');
        modal.classList.add('hidden');
    }
};

window.saveTindakLanjutItjen = async function (e) {
    e.preventDefault();
    if (!requireWriteAccess(['program', 'admin'])) return;
    const id = document.getElementById('tlItjenId').value;
    const uraian = sanitizeHTML(document.getElementById('tlItjUraian').value.trim());
    const linkBukti = document.getElementById('tlItjLink').value.trim();
    const found = (DB.masukanItjen || []).find(x => String(x.id) === String(id));
    if (found) {
        found.tindakLanjut = uraian;
        found.linkBuktiTl = linkBukti;
        found.tlBy = currentUser.name;
        found.tlAt = new Date().toLocaleDateString('id-ID');
        found.statusPudir2 = 'Menunggu Validasi Pudir 2';
    }
    await saveToMySQL();
    window.closeTindakLanjutItjenModal();
    showToast('Tindak lanjut & bukti berhasil dikirim!');
    if (typeof renderItjenView === 'function') renderItjenView(document.getElementById('mainContent'));
};

window.openPudir2Modal = function (id) {
    if (!requireWriteAccess(['pudir2', 'admin'])) return;
    document.getElementById('pudir2ItjenId').value = id;
    const found = (DB.masukanItjen || []).find(x => x.id === id);
    if (found) document.getElementById('pudir2Choice').value = found.statusPudir2 === 'Disetujui' ? 'Disetujui' : 'Perbaikan';
    const modal = document.getElementById('pudir2Modal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.closePudir2Modal = function () {
    const modal = document.getElementById('pudir2Modal');
    if (modal) {
        modal.classList.remove('flex');
        modal.classList.add('hidden');
    }
};

window.submitPudir2Validation = async function () {
    if (!requireWriteAccess(['pudir2', 'admin'])) return;
    const id = document.getElementById('pudir2ItjenId').value;
    const choice = document.getElementById('pudir2Choice').value;
    const found = (DB.masukanItjen || []).find(x => x.id === id);
    if (found) found.statusPudir2 = choice;
    await saveToMySQL();
    window.closePudir2Modal();
    showToast(`Validasi Pudir 2 disimpan: ${choice}`);
    if (typeof renderItjenView === 'function') renderItjenView(document.getElementById('mainContent'));
};

window.deleteItjenItem = async function (idx) {
    if (!requireWriteAccess(['admin', 'direktur'])) return;
    if (confirm('Hapus temuan ITJEN ini?')) {
        DB.masukanItjen.splice(idx, 1);
        await saveToMySQL();
        showToast('Temuan ITJEN dihapus.', 'info');
        if (typeof renderItjenView === 'function') renderItjenView(document.getElementById('mainContent'));
    }
};

window.triggerPrintItjenReport = function () {
    window.print();
};

// =========================================================================
// MANAJEMEN RISIKO 5x5 & EXPORT/IMPORT CSV RISIKO
// =========================================================================
window.lastRisikoErrorLog = window.lastRisikoErrorLog || [];


window.openExportRisikoCsvModal = function () {
    const modal = document.getElementById('exportRisikoCsvModal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.closeExportRisikoCsvModal = function () {
    const modal = document.getElementById('exportRisikoCsvModal');
    if (modal) {
        modal.classList.remove('flex');
        modal.classList.add('hidden');
    }
};

window.executeDownloadRisikoCSV = function () {
    let cols = [];
    const headers = [
        'Nomor', 'Sasaran Kinerja', 'Indikator Kinerja', 'Program Kerja', 'Tahun Risiko',
        'Pernyataan Risiko / Kejadian Risiko', 'Penyebab Internal', 'Penyebab Eksternal', 'Dampak Risiko',
        'Probabilitas Awal (1-5)', 'Dampak Awal (1-5)', 'Skor Awal (P x D)', 'Ada Langkah Pengendalian?',
        'Uraian Langkah Pengendalian', 'Apakah Memadai?', 'Probabilitas Residu (1-5)', 'Dampak Residu (1-5)',
        'Skor Residu (P x D)', 'Kuadran & Level', 'Unit / Prodi'
    ];

    for (let i = 1; i <= 20; i++) {
        const chk = document.getElementById(`c_csv_${i}`);
        if (chk && chk.checked) cols.push(i - 1);
    }

    if (cols.length === 0) {
        showToast('Pilih minimal 1 kolom untuk didownload!', 'error');
        return;
    }

    const activeYearFilter = (typeof filterRisikoTahun !== 'undefined' && filterRisikoTahun) ? filterRisikoTahun : 'Semua';
    let csvRows = [cols.map(idx => `"${headers[idx]}"`).join(',')];

    let targetRisikoList = DB.risiko || [];
    if (activeYearFilter !== 'Semua') {
        targetRisikoList = targetRisikoList.filter(r => (r.tahun || '2025') === activeYearFilter);
    }
    if (currentUser.role === 'ketua_unit') {
        targetRisikoList = targetRisikoList.filter(r => r.unit === currentUser.unit);
    }

    targetRisikoList.forEach((r, index) => {
        const progObj = (DB.capaian || []).find(c => c.unit === r.unit && c.targetDirektur === r.targetDirektur);
        const programKerja = progObj ? progObj.program : '-';

        const renstraIk = (DB.renstraIndikatorKinerja || []).find(ik => ik.namaIndikator === r.targetDirektur);
        const sasaranKinerjaObj = renstraIk ? (DB.renstraSasaranKinerja || []).find(sk => sk.id === renstraIk.sasaranKinerjaId) : null;
        const sasaranKinerja = sasaranKinerjaObj ? sasaranKinerjaObj.sasaranKinerja : '-';

        const rowData = [
            index + 1,
            sasaranKinerja,
            r.targetDirektur || '-',
            programKerja,
            r.tahun || '2025',
            r.pernyataan || '-',
            r.sebabInternal || '-',
            r.sebabEksternal || '-',
            r.dampak || '-',
            r.prob1 || 1,
            r.damp1 || 1,
            r.skor1 || 1,
            r.adaPengendalian || 'Ya',
            r.uraianPengendalian || '-',
            r.memadai || 'Memadai',
            r.prob2 || 1,
            r.damp2 || 1,
            r.skor2 || 1,
            r.kuadran2 || '-',
            r.unit || '-'
        ];

        const selectedRow = cols.map(idx => `"${String(rowData[idx]).replace(/"/g, '""')}"`);
        csvRows.push(selectedRow.join(','));
    });

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', `manajemen_risiko_${activeYearFilter}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.closeExportRisikoCsvModal();
    showToast('File CSV Manajemen Risiko berhasil diunduh!');
};

window.openRisikoModal = function (mode = 'add', id = null, realIdx = -1) {
    const modal = document.getElementById('risikoModal');
    if (!modal) return;

    const titleEl = document.getElementById('risikoModalTitle');
    const editId = document.getElementById('editRisikoId');
    const editIdx = document.getElementById('editRisikoIdx');

    if (mode === 'edit') {
        let found = null;
        if (realIdx !== -1 && DB.risiko[realIdx]) {
            found = DB.risiko[realIdx];
        } else if (id) {
            realIdx = DB.risiko.findIndex(item => String(item.id) === String(id));
            if (realIdx !== -1) found = DB.risiko[realIdx];
        }

        if (found) {
            if (titleEl) titleEl.innerText = 'Edit Pernyataan Risiko & Matriks 5x5';
            if (editId) editId.value = found.id || '';
            if (editIdx) editIdx.value = realIdx;

            document.getElementById('rIndikatorRef').value = found.targetDirektur || '';
            document.getElementById('rTahun').value = found.tahun || '2025';
            document.getElementById('rPernyataan').value = found.pernyataan || '';
            document.getElementById('rInternal').value = found.sebabInternal || '';
            document.getElementById('rEksternal').value = found.sebabEksternal || '';
            document.getElementById('rDampak').value = found.dampak || '';
            document.getElementById('rProb1').value = found.prob1 || 3;
            document.getElementById('rDamp1').value = found.damp1 || 4;
            document.getElementById('rAda').value = found.adaPengendalian || 'Ya';
            document.getElementById('rUraian').value = found.uraianPengendalian || '';
            document.getElementById('rMemadai').value = found.memadai || 'Memadai';
            document.getElementById('rProb2').value = found.prob2 || 2;
            document.getElementById('rDamp2').value = found.damp2 || 2;
        }
    } else {
        if (titleEl) titleEl.innerText = 'Input Pernyataan Risiko & Matriks 5x5';
        if (editId) editId.value = '';
        if (editIdx) editIdx.value = '-1';
        document.getElementById('rPernyataan').value = '';
        document.getElementById('rInternal').value = '';
        document.getElementById('rEksternal').value = '';
        document.getElementById('rDampak').value = '';
        document.getElementById('rUraian').value = '';
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
};

window.saveRisiko = async function (e) {
    e.preventDefault();
    const editId = document.getElementById('editRisikoId').value;
    const editIdx = parseInt(document.getElementById('editRisikoIdx').value, 10);

    const selInd = document.getElementById('rIndikatorRef');
    const selectedOpt = selInd.options[selInd.selectedIndex];
    const targetDirRef = selInd.value;
    const timKeyRef = selectedOpt ? selectedOpt.getAttribute('data-timkey') : currentUser.timKey;
    const tahunRisiko = document.getElementById('rTahun').value;

    const p1 = parseInt(document.getElementById('rProb1').value, 10);
    const d1 = parseInt(document.getElementById('rDamp1').value, 10);
    const res1 = calculateSkorRisiko(p1, d1);

    const p2 = parseInt(document.getElementById('rProb2').value, 10);
    const d2 = parseInt(document.getElementById('rDamp2').value, 10);
    const res2 = calculateSkorRisiko(p2, d2);

    let targetIndex = -1;
    if (editIdx >= 0 && editIdx < DB.risiko.length) {
        targetIndex = editIdx;
    } else if (editId) {
        targetIndex = DB.risiko.findIndex(item => String(item.id) === String(editId));
    }

    const risikoPayload = {
        id: targetIndex !== -1 ? DB.risiko[targetIndex].id : ('r_' + Date.now()),
        unit: currentUser.unit,
        timKey: timKeyRef,
        targetDirektur: targetDirRef,
        tahun: tahunRisiko,
        pernyataan: document.getElementById('rPernyataan').value,
        sebabInternal: document.getElementById('rInternal').value,
        sebabEksternal: document.getElementById('rEksternal').value,
        dampak: document.getElementById('rDampak').value,
        prob1: p1, damp1: d1, skor1: res1.skor, kuadran1: res1.kuadran,
        adaPengendalian: document.getElementById('rAda').value,
        uraianPengendalian: document.getElementById('rUraian').value,
        memadai: document.getElementById('rMemadai').value,
        prob2: p2, damp2: d2, skor2: res2.skor, kuadran2: res2.kuadran, warnaResidu: res2.warna
    };

    if (targetIndex !== -1) {
        DB.risiko[targetIndex] = risikoPayload;
        showToast('Data risiko berhasil diperbarui!');
    } else {
        DB.risiko.push(risikoPayload);
        showToast('Data risiko berhasil diinput!');
    }

    if (typeof syncToGoogleSheets === 'function') {
        await syncToGoogleSheets('Program Kerja dan Peta Resiko', risikoPayload);
    }
    await saveToMySQL();

    if (typeof closeRisikoModal === 'function') closeRisikoModal();
    if (typeof renderRisikoView === 'function') renderRisikoView(document.getElementById('mainContent'));
};

window.confirmDeleteRisiko = async function (id, realIdx = -1) {
    let targetIndex = -1;
    if (realIdx >= 0 && realIdx < DB.risiko.length) {
        targetIndex = realIdx;
    } else {
        targetIndex = DB.risiko.findIndex(item => String(item.id) === String(id));
    }

    if (targetIndex === -1) {
        showToast('Data risiko tidak ditemukan!', 'error');
        return;
    }

    const item = DB.risiko[targetIndex];
    if (confirm(`Apakah Anda yakin ingin menghapus data risiko "${item ? item.pernyataan : ''}"?`)) {
        DB.risiko.splice(targetIndex, 1);
        await saveToMySQL();
        showToast('Data risiko berhasil dihapus.', 'info');
        if (typeof renderRisikoView === 'function') renderRisikoView(document.getElementById('mainContent'));
    }
};

window.downloadTemplateRisiko = function () {
    const headers = [
        'No.', 'Unit / Prodi', 'Indikator Kinerja', 'Tahun Risiko',
        'Pernyataan Risiko / Kejadian Risiko', 'Penyebab Internal', 'Penyebab Eksternal',
        'Dampak Risiko', 'Probabilitas Awal (1-5)', 'Dampak Awal (1-5)',
        'Ada Langkah Pengendalian?', 'Uraian Langkah Pengendalian', 'Apakah Memadai?',
        'Probabilitas Residu (1-5)', 'Dampak Residu (1-5)'
    ];
    const sampleRow = [
        '1', currentUser.unit, 'Meningkatnya Kualitas Lulusan', '2025',
        'Keterlambatan pelaporan nilai', 'Kendala sistem LMS', 'Koneksi internet tidak stabil',
        'Penilaian terlambat', '3', '4', 'Ya', 'Pelatihan berkala', 'Memadai', '2', '2'
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), sampleRow.join(',')].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'template_peta_risiko_ki_jaro.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Template Peta Risiko berhasil diunduh!');
};

window.handleImportRisiko = async function (event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function (e) {
        const text = e.target.result;
        const separator = text.includes(';') ? ';' : ',';
        const rows = text.split('\n').map(r => r.split(separator).map(val => val.trim().replace(/^"|"$/g, '')));

        let successCount = 0;
        let failCount = 0;
        lastRisikoErrorLog = ['Baris,Unit/Prodi,Pernyataan Risiko,Keterangan Error'];

        for (let i = 1; i < rows.length; i++) {
            const cols = rows[i];
            if (cols.length < 3 || !cols[1]) continue;

            const rowNum = i + 1;
            const fileUnit = (cols[1] || '').trim();
            const indikatorKinerja = (cols[2] || '').trim();
            const tahunRisiko = (cols[3] || '2025').trim();
            const pernyataan = (cols[4] || '').trim();

            if (currentUser.role === 'ketua_unit' && fileUnit.toLowerCase() !== currentUser.unit.toLowerCase()) {
                failCount++;
                lastRisikoErrorLog.push(`${rowNum},"${fileUnit}","${pernyataan}","Unit pada file (${fileUnit}) tidak sesuai dengan unit login Anda (${currentUser.unit})"`);
                continue;
            }

            const p1 = parseInt(cols[8], 10) || 3;
            const d1 = parseInt(cols[9], 10) || 3;
            const res1 = calculateSkorRisiko(p1, d1);

            const p2 = parseInt(cols[13], 10) || 2;
            const d2 = parseInt(cols[14], 10) || 2;
            const res2 = calculateSkorRisiko(p2, d2);

            DB.risiko.push({
                id: 'r_imp_' + Date.now() + '_' + i,
                unit: fileUnit || currentUser.unit,
                timKey: currentUser.timKey || 'Akademik',
                targetDirektur: indikatorKinerja || '-',
                tahun: tahunRisiko,
                pernyataan: pernyataan || 'Risiko dari Import',
                sebabInternal: cols[5] || '-',
                sebabEksternal: cols[6] || '-',
                dampak: cols[7] || '-',
                prob1: p1, damp1: d1, skor1: res1.skor, kuadran1: res1.kuadran,
                adaPengendalian: cols[10] || 'Ya',
                uraianPengendalian: cols[11] || '-',
                memadai: cols[12] || 'Memadai',
                prob2: p2, damp2: d2, skor2: res2.skor, kuadran2: res2.kuadran, warnaResidu: res2.warna
            });
            successCount++;
        }

        await saveToMySQL();
        event.target.value = '';

        const logBtn = document.getElementById('btnDownloadLogRisiko');
        if (failCount > 0) {
            if (logBtn) logBtn.classList.remove('hidden');
            showToast(`Import selesai: ${successCount} sukses, ${failCount} gagal. Silakan download log error.`, 'error');
        } else {
            if (logBtn) logBtn.classList.add('hidden');
            showToast(`Import Peta Risiko Berhasil! ${successCount} data ditambahkan ke sistem & database.`);
        }
        if (typeof renderRisikoView === 'function') renderRisikoView(document.getElementById('mainContent'));
    };
    reader.readAsText(file);
};

window.downloadLogRisikoError = function () {
    const csvContent = 'data:text/csv;charset=utf-8,' + lastRisikoErrorLog.join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'log_error_import_risiko.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

// =========================================================================
// IMPORT / TEMPLATE CSV CAPAIAN KINERJA
// =========================================================================
window.lastCapaianErrorLog = window.lastCapaianErrorLog || [];

window.downloadTemplateCapaian = function () {
    const headers = [
        'Unit / Prodi',
        'Indikator Utama (Direktur)',
        'Kategori (Utama/Support)',
        'Program Kerja Intervensi',
        'Tahun',
        'Periode (TW 1/TW 2/TW 3/TW 4/Tahunan)',
        'Target',
        'Realisasi',
        'Satuan',
        'Link Bukti Kinerja',
        'Permasalahan'
    ];

    const myCascading = (DB.cascadingTim || []).find(ct => ct.unitTargets && ct.unitTargets.includes(currentUser.unit));
    const sampleIndikator = myCascading ? myCascading.targetDirektur : 'Meningkatnya Kualitas Lulusan';
    const sampleTahun = myCascading ? (myCascading.tahun || '2025') : '2025';
    const dirObj = (DB.cascadingDirektur || []).find(cd => cd.target === sampleIndikator && String(cd.tahun || '2025') === String(sampleTahun))
        || (DB.cascadingDirektur || []).find(cd => cd.target === sampleIndikator);
    const isUtama = (dirObj && myCascading && typeof isTimUtamaInDir === 'function' && typeof isUnitUtamaInTim === 'function')
        ? (isTimUtamaInDir(dirObj, myCascading.timKey) && isUnitUtamaInTim(myCascading, currentUser.unit))
        : true;

    const sampleRow = [
        `"${currentUser.unit}"`,
        `"${sampleIndikator}"`,
        `"${isUtama ? 'Utama' : 'Support'}"`,
        `"Workshop Kurikulum Vokasi"`,
        `"${sampleTahun}"`,
        `"TW 1"`,
        `"${dirObj && dirObj.targetVal !== undefined ? dirObj.targetVal : 100}"`,
        `"90.5"`,
        `"${dirObj ? (dirObj.satuan || '%') : '%'}"`,
        `"https://drive.google.com/..."`,
        `"Keterbatasan fasilitas laboratorium"`
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.map(h => `"${h}"`).join(','), sampleRow.join(',')].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `template_capaian_kinerja_${currentUser.unit.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Template Capaian Kinerja sesuai tabel terbaru berhasil diunduh!');
};

window.handleImportCapaian = async function (event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function (e) {
        const text = e.target.result;
        const separator = text.includes(';') ? ';' : ',';
        const rows = text.split(/\r?\n/).filter(line => line.trim() !== '').map(r => r.split(separator).map(val => val.trim().replace(/^"|"$/g, '')));

        if (rows.length < 2) {
            showToast('File CSV kosong atau tidak sesuai format!', 'error');
            return;
        }

        const headerCols = rows[0].map(h => h.toLowerCase());
        const isNewFormat = headerCols.length >= 9 && headerCols[0].includes('unit');

        let successCount = 0;
        let failCount = 0;
        lastCapaianErrorLog = ['Baris,Unit,Indikator Kinerja,Periode,Keterangan Error'];

        for (let i = 1; i < rows.length; i++) {
            const cols = rows[i];
            if (cols.length < 2 || (!cols[0] && !cols[1])) continue;

            const rowNum = i + 1;
            let fileUnit, indikator, program, tahun, triwulan, targetInput, realisasi, satuanInput, linkBukti, permasalahan;

            if (isNewFormat) {
                fileUnit = (cols[0] || currentUser.unit).trim();
                indikator = (cols[1] || '').trim();
                program = (cols[3] || '').trim();
                tahun = (cols[4] || '2025').trim();
                triwulan = (cols[5] || 'TW 1').trim();
                targetInput = parseFloat(cols[6]);
                realisasi = parseFloat(cols[7]) || 0;
                satuanInput = (cols[8] || '').trim();
                linkBukti = (cols[9] || '').trim();
                permasalahan = (cols[10] || '').trim();
            } else {
                fileUnit = currentUser.unit;
                indikator = (cols[0] || '').trim();
                program = (cols[1] || '').trim();
                triwulan = (cols[2] || 'TW 1').trim();
                tahun = (cols[3] || '2025').trim();
                realisasi = parseFloat(cols[4]) || 0;
                linkBukti = (cols[5] || '').trim();
                permasalahan = (cols[6] || '').trim();
            }

            const activeUnit = currentUser.role === 'ketua_unit' ? currentUser.unit : (fileUnit || currentUser.unit);

            if (currentUser.role === 'ketua_unit' && fileUnit && fileUnit.toLowerCase() !== currentUser.unit.toLowerCase()) {
                failCount++;
                lastCapaianErrorLog.push(`${rowNum},"${fileUnit}","${indikator}","${triwulan}","Unit pada file (${fileUnit}) tidak sesuai dengan unit login Anda (${currentUser.unit})"`);
                continue;
            }

            const ctMatch = (DB.cascadingTim || []).find(ct =>
                Array.isArray(ct.unitTargets) &&
                ct.unitTargets.some(u => u.toLowerCase() === activeUnit.toLowerCase()) &&
                ct.targetDirektur.toLowerCase() === indikator.toLowerCase() &&
                String(ct.tahun || '2025') === String(tahun)
            ) || (DB.cascadingTim || []).find(ct =>
                Array.isArray(ct.unitTargets) &&
                ct.unitTargets.some(u => u.toLowerCase() === activeUnit.toLowerCase()) &&
                ct.targetDirektur.toLowerCase() === indikator.toLowerCase()
            );

            if (currentUser.role === 'ketua_unit' && !ctMatch) {
                failCount++;
                lastCapaianErrorLog.push(`${rowNum},"${activeUnit}","${indikator}","${triwulan}","Indikator tidak dicascadingkan ke unit Anda (${activeUnit})"`);
                continue;
            }

            const isDuplicate = (DB.capaian || []).some(c =>
                c.unit.toLowerCase() === activeUnit.toLowerCase() &&
                c.targetDirektur.toLowerCase() === indikator.toLowerCase() &&
                c.triwulan.toLowerCase() === triwulan.toLowerCase() &&
                String(c.tahun || '2025') === String(tahun)
            );

            if (isDuplicate) {
                failCount++;
                lastCapaianErrorLog.push(`${rowNum},"${activeUnit}","${indikator}","${triwulan}","Indikator kinerja pada triwulan dan tahun yang sama sudah diinput sebelumnya"`);
                continue;
            }

            const dirRef = (DB.cascadingDirektur || []).find(cd => cd.target.toLowerCase() === indikator.toLowerCase() && String(cd.tahun || '2025') === String(tahun))
                || (DB.cascadingDirektur || []).find(cd => cd.target.toLowerCase() === indikator.toLowerCase());
            const timKeyRef = ctMatch ? ctMatch.timKey : (dirRef && dirRef.timKeys && dirRef.timKeys.length > 0 ? dirRef.timKeys[0] : (currentUser.timKey || 'Akademik'));

            const isUtama = (dirRef && ctMatch && typeof isTimUtamaInDir === 'function' && typeof isUnitUtamaInTim === 'function')
                ? (isTimUtamaInDir(dirRef, ctMatch.timKey) && isUnitUtamaInTim(ctMatch, activeUnit))
                : (ctMatch && typeof isUnitUtamaInTim === 'function' ? isUnitUtamaInTim(ctMatch, activeUnit) : false);

            const defaultTarget = dirRef && dirRef.targetVal !== undefined ? Number(dirRef.targetVal) : 100;
            const defaultSatuan = dirRef ? (dirRef.satuan || '%') : '%';

            const finalTarget = isUtama ? defaultTarget : (!isNaN(targetInput) && targetInput > 0 ? targetInput : defaultTarget);
            const finalSatuan = isUtama ? defaultSatuan : (satuanInput || defaultSatuan);

            DB.capaian.push({
                id: 'cp_imp_' + Date.now() + '_' + i,
                unit: activeUnit,
                timKey: timKeyRef,
                parentTarget: ctMatch ? ctMatch.targetDirektur : (dirRef ? dirRef.target : null),
                targetDirektur: dirRef ? dirRef.target : indikator,
                kategori: isUtama ? 'Utama' : 'Support',
                tahun: tahun,
                program: program,
                triwulan: triwulan,
                satuan: finalSatuan,
                target: finalTarget,
                realisasi: realisasi,
                status: 'Menunggu Validasi',
                permasalahan: permasalahan,
                rekomendasi: '',
                penyesuaian: [],
                linkBukti: linkBukti,
                statusTindakLanjut: 'Belum Ditindaklanjuti',
                linkBuktiTindakLanjut: ''
            });
            successCount++;
        }

        await saveToMySQL();
        event.target.value = '';

        const logBtn = document.getElementById('btnDownloadLogCapaian');
        if (failCount > 0) {
            if (logBtn) logBtn.classList.remove('hidden');
            showToast(`Import selesai: ${successCount} sukses, ${failCount} gagal. Download log error untuk melihat detail.`, 'error');
        } else {
            if (logBtn) logBtn.classList.add('hidden');
            showToast(`Import Capaian Kinerja Berhasil! ${successCount} data ditambahkan sesuai struktur tabel terbaru.`);
        }
        if (typeof renderCapaianView === 'function') renderCapaianView(document.getElementById('mainContent'));
    };
    reader.readAsText(file);
};

window.downloadLogCapaianError = function () {
    const csvContent = 'data:text/csv;charset=utf-8,' + lastCapaianErrorLog.join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', 'log_error_import_capaian.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

// =========================================================================
// CAPAIAN INDIVIDU KETUA TIM (SINGLE SOURCE OF TRUTH)
// =========================================================================
(function setupCapaianIndividuTim() {
    function wrapRenderCapaianView() {
        const orig = window.renderCapaianView;
        if (typeof orig !== 'function' || orig.__wrappedByCapaianTim) return;

        window.renderCapaianView = function (container) {
            if (currentUser && currentUser.role === 'tim_kerja') {
                const backup = DB.capaian;
                DB.capaian = (backup || []).filter(c => {
                    if (c.timKey !== currentUser.timKey) return false;
                    const diturunkan = (DB.cascadingUnit || []).some(cu =>
                        cu.targetDirektur === c.targetDirektur &&
                        String(cu.tahun || '2025') === String(c.tahun || '2025')
                    );
                    return !diturunkan;
                });
                try {
                    return orig.apply(this, arguments);
                } finally {
                    DB.capaian = backup;
                }
            }
            return orig.apply(this, arguments);
        };
        window.renderCapaianView.__wrappedByCapaianTim = true;
    }

    function injectTambahCapaianIndividuButton() {
        if (!currentUser || currentUser.role !== 'tim_kerja') return;
        if (document.getElementById('btnTambahCapaianIndividu')) return;

        const main = document.getElementById('mainContent');
        if (!main) return;

        let targetBtn = null;
        main.querySelectorAll('button').forEach(btn => {
            if (btn.innerText.includes('Template') || btn.innerText.includes('Import')) {
                targetBtn = btn;
            }
        });
        if (!targetBtn) return;

        const btn = document.createElement('button');
        btn.id = 'btnTambahCapaianIndividu';
        btn.className = 'px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center space-x-2 shadow-sm ml-2';
        btn.innerHTML = '<i class="fa-solid fa-plus"></i><span>Input Capaian Individu</span>';
        btn.onclick = () => window.openInputCapaianIndividuModal();
        targetBtn.parentNode.insertBefore(btn, targetBtn);
    }

    function refreshDropdownCapaianIndividu(editTargetIndikator = null) {
        const selectInd = document.getElementById('ciIndikator');
        if (!selectInd) return;
        const tahunVal = String(document.getElementById('ciTahun').value || '').trim();
        const twVal = String(document.getElementById('ciTriwulan').value || 'TW 1').trim();

        if (!tahunVal) {
            selectInd.innerHTML = '<option value="">-- Isi Tahun Terlebih Dahulu --</option>';
            return;
        }

        const options = (DB.cascadingTim || []).filter(ct => {
            if (ct.timKey !== currentUser.timKey) return false;
            if (String(ct.tahun || '2025') !== tahunVal) return false;

            const sudahDiturunkan = (DB.cascadingUnit || []).some(cu =>
                cu.targetDirektur === ct.targetDirektur &&
                String(cu.tahun || '2025') === tahunVal
            ) || (Array.isArray(ct.unitTargets) && ct.unitTargets.length > 0);
            if (sudahDiturunkan) return false;

            const namaInd = ct.indikatorIndividu || ct.targetDirektur;
            if (editTargetIndikator && (namaInd === editTargetIndikator || ct.targetDirektur === editTargetIndikator)) return true;

            const sudahDiinput = (DB.capaian || []).some(c =>
                c.timKey === currentUser.timKey &&
                (c.targetDirektur === namaInd || c.targetDirektur === ct.targetDirektur) &&
                String(c.tahun || '2025') === tahunVal &&
                String(c.triwulan || '').toLowerCase() === twVal.toLowerCase()
            );
            return !sudahDiinput;
        });

        if (options.length === 0) {
            selectInd.innerHTML = `<option value="">-- Tidak ada indikator individu tersisa untuk Tahun ${tahunVal} (${twVal}) --</option>`;
        } else {
            selectInd.innerHTML = '<option value="">-- Pilih Indikator Kinerja Individu --</option>' + options.map(o => {
                const namaInd = o.indikatorIndividu || o.targetDirektur;
                const targetInfo = o.targetVal ? ` (Target: ${o.targetVal} ${o.satuan || ''})` : '';
                return `<option value="${o.id}" data-indikator="${namaInd}" data-target="${o.targetVal !== undefined ? o.targetVal : ''}" data-satuan="${o.satuan || ''}">${namaInd}${targetInfo}</option>`;
            }).join('');
        }
    }

    async function saveCapaianIndividu(e) {
        e.preventDefault();
        if (!currentUser || (currentUser.role !== 'tim_kerja' && currentUser.role !== 'admin')) return;

        const editId = document.getElementById('ciEditId').value;
        const selectInd = document.getElementById('ciIndikator');
        const selectedOpt = selectInd.options[selectInd.selectedIndex];
        if (!selectedOpt || !selectedOpt.value) {
            showToast('Pilih indikator individu yang tersedia terlebih dahulu.', 'error');
            return;
        }

        const indikatorNama = selectedOpt.getAttribute('data-indikator');
        const tahunVal = String(document.getElementById('ciTahun').value).trim();
        const twVal = String(document.getElementById('ciTriwulan').value).trim();

        const isDuplicate = (DB.capaian || []).some(c =>
            String(c.id) !== String(editId) &&
            c.timKey === currentUser.timKey &&
            c.targetDirektur === indikatorNama &&
            String(c.tahun || '2025') === tahunVal &&
            String(c.triwulan || '').toLowerCase() === twVal.toLowerCase()
        );
        if (isDuplicate) {
            showToast(`Peringatan: Capaian untuk "${indikatorNama}" pada ${twVal} Tahun ${tahunVal} sudah pernah diinput!`, 'error');
            return;
        }

        const payload = {
            id: editId || ('cp_tim_' + Date.now()),
            unit: currentUser.unit,
            timKey: currentUser.timKey,
            targetDirektur: indikatorNama,
            kategori: 'Support',
            tahun: tahunVal,
            triwulan: twVal,
            target: parseFloat(document.getElementById('ciTarget').value) || 0,
            realisasi: parseFloat(document.getElementById('ciRealisasi').value) || 0,
            satuan: document.getElementById('ciSatuan').value.trim() || '%',
            program: sanitizeHTML(document.getElementById('ciProgram').value || ''),
            linkBukti: document.getElementById('ciLinkBukti').value.trim() || '',
            permasalahan: sanitizeHTML(document.getElementById('ciPermasalahan').value || ''),
            status: 'Menunggu Validasi Direktur',
            rekomendasi: '',
            penyesuaian: [],
            statusTindakLanjut: 'Belum Ditindaklanjuti',
            linkBuktiTindakLanjut: '',
            isIndividuKetuaTim: true
        };

        if (editId) {
            const idx = DB.capaian.findIndex(c => String(c.id) === String(editId));
            if (idx >= 0) DB.capaian[idx] = payload;
            showToast('Capaian individu berhasil diperbarui.', 'info');
        } else {
            DB.capaian.push(payload);
            showToast('Capaian individu berhasil ditambahkan.');
        }

        await saveToMySQL();
        const modal = document.getElementById('inputCapaianIndividuModal');
        if (modal) {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }
        if (typeof renderCapaianView === 'function') renderCapaianView(document.getElementById('mainContent'));
    }

    window.openInputCapaianIndividuModal = function (editId = null) {
        if (!currentUser || (currentUser.role !== 'tim_kerja' && currentUser.role !== 'admin')) {
            showToast('Akses ditolak: Hanya Ketua Tim Kerja.', 'error');
            return;
        }

        let modal = document.getElementById('inputCapaianIndividuModal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'inputCapaianIndividuModal';
            modal.className = 'fixed inset-0 bg-slate-900/50 backdrop-blur-sm hidden items-center justify-center z-[100] p-4';
            modal.innerHTML = [
                '<div class="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">',
                '<div class="flex justify-between items-center border-b pb-3">',
                '<h3 class="font-bold text-slate-900 text-base">',
                '<i class="fa-solid fa-plus-circle text-indigo-600 mr-2"></i>',
                'Input Capaian Individu — Ketua Tim',
                '</h3>',
                '<button type="button" onclick="document.getElementById(\'inputCapaianIndividuModal\').classList.add(\'hidden\');document.getElementById(\'inputCapaianIndividuModal\').classList.remove(\'flex\');" class="text-slate-400 hover:text-slate-700">',
                '<i class="fa-solid fa-xmark text-lg"></i>',
                '</button>',
                '</div>',
                '<form id="formCapaianIndividu" class="space-y-3 text-xs">',
                '<input type="hidden" id="ciEditId" value="">',
                '<div class="grid grid-cols-2 gap-3">',
                '<div>',
                '<label class="font-bold text-slate-700 block mb-1">1. Tahun <span class="text-rose-500">*</span></label>',
                '<input type="number" id="ciTahun" placeholder="Contoh: 2025" required class="w-full p-2 border rounded-lg">',
                '</div>',
                '<div>',
                '<label class="font-bold text-slate-700 block mb-1">2. Triwulan <span class="text-rose-500">*</span></label>',
                '<select id="ciTriwulan" class="w-full p-2 border rounded-lg">',
                '<option>TW 1</option><option>TW 2</option><option>TW 3</option><option>TW 4</option><option>Tahunan</option>',
                '</select>',
                '</div>',
                '</div>',
                '<div>',
                '<label class="font-bold text-slate-700 block mb-1">3. Indikator Kinerja Individu (Belum Diturunkan) <span class="text-rose-500">*</span></label>',
                '<select id="ciIndikator" required class="w-full p-2 border rounded-lg bg-slate-50"></select>',
                '</div>',
                '<div class="grid grid-cols-3 gap-3">',
                '<div>',
                '<label class="font-bold text-slate-700 block mb-1">Target</label>',
                '<input type="number" step="any" id="ciTarget" required class="w-full p-2 border rounded-lg">',
                '</div>',
                '<div>',
                '<label class="font-bold text-slate-700 block mb-1">Realisasi</label>',
                '<input type="number" step="any" id="ciRealisasi" required class="w-full p-2 border rounded-lg">',
                '</div>',
                '<div>',
                '<label class="font-bold text-slate-700 block mb-1">Satuan</label>',
                '<input type="text" id="ciSatuan" placeholder="%/Dok" class="w-full p-2 border rounded-lg">',
                '</div>',
                '</div>',
                '<div>',
                '<label class="font-bold text-slate-700 block mb-1">Program / Uraian Pekerjaan</label>',
                '<textarea id="ciProgram" rows="2" required class="w-full p-2 border rounded-lg"></textarea>',
                '</div>',
                '<div>',
                '<label class="font-bold text-slate-700 block mb-1">Link Bukti Kinerja</label>',
                '<input type="url" id="ciLinkBukti" placeholder="https://..." class="w-full p-2 border rounded-lg">',
                '</div>',
                '<div>',
                '<label class="font-bold text-slate-700 block mb-1">Permasalahan</label>',
                '<textarea id="ciPermasalahan" rows="2" class="w-full p-2 border rounded-lg"></textarea>',
                '</div>',
                '<div class="flex justify-end space-x-2 pt-3 border-t">',
                '<button type="button" onclick="document.getElementById(\'inputCapaianIndividuModal\').classList.add(\'hidden\');document.getElementById(\'inputCapaianIndividuModal\').classList.remove(\'flex\');" class="px-4 py-2 bg-slate-200 rounded-xl text-xs font-medium">Batal</button>',
                '<button type="submit" class="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold">Simpan</button>',
                '</div>',
                '</form>',
                '</div>'
            ].join('');
            document.body.appendChild(modal);
            modal.querySelector('#formCapaianIndividu').addEventListener('submit', saveCapaianIndividu);
            modal.querySelector('#ciTahun').addEventListener('input', () => refreshDropdownCapaianIndividu());
            modal.querySelector('#ciTriwulan').addEventListener('change', () => refreshDropdownCapaianIndividu());
            modal.querySelector('#ciIndikator').addEventListener('change', function () {
                const opt = this.options[this.selectedIndex];
                if (opt && opt.value) {
                    const t = opt.getAttribute('data-target');
                    const s = opt.getAttribute('data-satuan');
                    if (t !== '') document.getElementById('ciTarget').value = t;
                    if (s !== '') document.getElementById('ciSatuan').value = s;
                }
            });
        }

        if (editId) {
            const editItem = (DB.capaian || []).find(c => String(c.id) === String(editId));
            if (editItem) {
                modal.querySelector('#ciEditId').value = editItem.id;
                modal.querySelector('#ciTahun').value = editItem.tahun || '2025';
                modal.querySelector('#ciTriwulan').value = editItem.triwulan || 'TW 1';
                refreshDropdownCapaianIndividu(editItem.targetDirektur);
                const selectInd = modal.querySelector('#ciIndikator');
                const opt = Array.from(selectInd.options).find(o => o.getAttribute('data-indikator') === editItem.targetDirektur);
                if (opt) selectInd.value = opt.value;
                modal.querySelector('#ciTarget').value = editItem.target !== undefined ? editItem.target : '';
                modal.querySelector('#ciRealisasi').value = editItem.realisasi !== undefined ? editItem.realisasi : '';
                modal.querySelector('#ciSatuan').value = editItem.satuan || '';
                modal.querySelector('#ciProgram').value = editItem.program || '';
                modal.querySelector('#ciLinkBukti').value = editItem.linkBukti || '';
                modal.querySelector('#ciPermasalahan').value = editItem.permasalahan || '';
            }
        } else {
            modal.querySelector('#ciEditId').value = '';
            modal.querySelector('#ciTahun').value = (typeof filterCapaianTahun !== 'undefined' && filterCapaianTahun !== 'Semua') ? filterCapaianTahun : '2025';
            modal.querySelector('#ciTriwulan').value = 'TW 1';
            modal.querySelector('#ciTarget').value = '';
            modal.querySelector('#ciRealisasi').value = '';
            modal.querySelector('#ciSatuan').value = '';
            modal.querySelector('#ciProgram').value = '';
            modal.querySelector('#ciLinkBukti').value = '';
            modal.querySelector('#ciPermasalahan').value = '';
            refreshDropdownCapaianIndividu();
        }

        modal.classList.remove('hidden');
        modal.classList.add('flex');
    };

    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => {
            wrapRenderCapaianView();
            injectTambahCapaianIndividuButton();
        }, 500);
    });

    let _tmr = null;
    const obs = new MutationObserver(() => {
        clearTimeout(_tmr);
        _tmr = setTimeout(() => {
            wrapRenderCapaianView();
            if (currentUser && currentUser.role === 'tim_kerja') {
                injectTambahCapaianIndividuButton();
            }
        }, 150);
    });

    if (document.body) {
        obs.observe(document.body, { childList: true, subtree: true });
    }
})();
