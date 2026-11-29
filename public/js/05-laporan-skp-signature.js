// =========================================================================
// KI-JARO LAPORAN CAPAIAN, SKP BERJENJANG, QR/MANUAL SIG & SKP DIREKTUR
// =========================================================================

window.deleteLaporanKinerja = async function (id) {
    if (!requireWriteAccess(['admin'])) return;
    if (confirm('Hapus request Laporan Capaian Kinerja ini secara permanen?')) {
        DB.approvalLaporan = (DB.approvalLaporan || []).filter(x => String(x.id) !== String(id));
        await saveToMySQL();
        showToast('Laporan Capaian Kinerja berhasil dihapus.', 'info');
        if (typeof renderLaporanView === 'function') renderLaporanView(document.getElementById('mainContent'));
    }
};

window.deleteSKP = async function (id) {
    if (!requireWriteAccess(['admin'])) return;
    if (confirm('Hapus request Laporan SKP ini secara permanen?')) {
        DB.approvalSKP = (DB.approvalSKP || []).filter(x => String(x.id) !== String(id));
        await saveToMySQL();
        showToast('Laporan SKP berhasil dihapus.', 'info');
        if (typeof renderLaporanView === 'function') renderLaporanView(document.getElementById('mainContent'));
    }
};

window.syncSelectedPejabatPenilaiSKP = function () {
    const sel = document.getElementById('skpDirName');
    const nipEl = document.getElementById('skpDirNip');
    if (!sel || !nipEl || sel.tagName !== 'SELECT') return;
    const opt = sel.options[sel.selectedIndex];
    if (opt) {
        nipEl.value = opt.getAttribute('data-nip') || '-';
    }
};

window.openRequestLaporanKinerjaModal = function () {
    const modal = document.getElementById('reqLapKinerjaModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (typeof syncSelectedTimNip === 'function') syncSelectedTimNip('reqLapSign2', 'reqLapSign2Nip');
    window.populateReqLapIndikatorList();
};

window.populateReqLapIndikatorList = function () {
    const yr = document.getElementById('reqLapTahun').value;
    const tw = document.getElementById('reqLapTw').value;
    const cont = document.getElementById('reqLapIndikatorContainer');
    if (!cont) return;

    const myCaps = (DB.capaian || []).filter(c => {
        const matchYr = String(c.tahun || '2025') === String(yr);
        const matchTw = String(c.triwulan || '').trim().toUpperCase() === String(tw).trim().toUpperCase();
        if (currentUser.role === 'admin' || currentUser.role === 'direktur') return matchYr && matchTw;
        if (currentUser.role === 'tim_kerja') return matchYr && matchTw && c.timKey === currentUser.timKey;
        return matchYr && matchTw && (c.unit === currentUser.unit || c.inputByUsername === currentUser.username);
    });

    if (myCaps.length === 0) {
        cont.innerHTML = `<p class="text-slate-400 italic text-center py-2">Belum ada capaian terinput pada ${tw} Tahun ${yr}.</p>`;
        return;
    }
    cont.innerHTML = myCaps.map(c => `
        <label class="flex items-center justify-between p-2 bg-white rounded-lg border">
            <span class="flex items-center space-x-2">
                <input type="checkbox" name="reqLapCapCheck" value="${c.id}" checked class="rounded text-blue-600">
                <span class="font-semibold text-slate-800">${sanitizeHTML(c.targetDirektur)}</span>
            </span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold ${c.status === 'Valid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">${c.status}</span>
        </label>
    `).join('');
};

window.submitRequestLaporanKinerja = async function (e) {
    e.preventDefault();
    const checked = Array.from(document.querySelectorAll('input[name="reqLapCapCheck"]:checked')).map(x => x.value);
    if (checked.length === 0) {
        showToast('Pilih minimal 1 capaian indikator!', 'error');
        return;
    }
    const yr = document.getElementById('reqLapTahun').value;
    const tw = document.getElementById('reqLapTw').value;
    const newReq = {
        id: 'reqlap_' + Date.now(),
        tahun: yr,
        triwulan: tw,
        requesterUsername: currentUser.username,
        requesterName: currentUser.name,
        unit: currentUser.unit,
        timKey: currentUser.timKey || 'Akademik',
        capaianIds: checked,
        sign1: document.getElementById('reqLapSign1').value.trim(),
        sign1Nip: document.getElementById('reqLapSign1Nip') ? document.getElementById('reqLapSign1Nip').value.trim() : '-',
        sign2: document.getElementById('reqLapSign2').value.trim(),
        sign2Nip: document.getElementById('reqLapSign2Nip') ? document.getElementById('reqLapSign2Nip').value.trim() : '-',
        sign3: document.getElementById('reqLapSign3').value.trim(),
        sign3Nip: document.getElementById('reqLapSign3Nip') ? document.getElementById('reqLapSign3Nip').value.trim() : '-'
    };
    DB.approvalLaporan.push(newReq);
    if (typeof recordAuditLog === 'function') {
        recordAuditLog('Request Laporan Kinerja', 'Laporan', `Mengajukan laporan capaian kinerja periode ${tw} ${yr}`);
    }
    await saveToMySQL();
    document.getElementById('reqLapKinerjaModal').classList.add('hidden');
    showToast('Request Laporan Capaian Kinerja berhasil ditambahkan!');
    if (typeof renderLaporanView === 'function') renderLaporanView(document.getElementById('mainContent'));
};

window.previewAndPrintLaporanKinerja = function (reqId) {
    const req = (DB.approvalLaporan || []).find(x => x.id === reqId);
    if (!req) return;
    const caps = (DB.capaian || []).filter(c => req.capaianIds.includes(c.id));
    const allValid = caps.length > 0 && caps.every(c => c.status === 'Valid');
    const area = document.getElementById('printableArea');
    if (!area) return;

    const hashDir = typeof generateSimpleDocHash === 'function' ? generateSimpleDocHash(`LAPKIN-DIR|${req.id}|${req.sign1}|${req.tahun}|${req.triwulan}`) : 'HASH-DIR';
    const hashTim = typeof generateSimpleDocHash === 'function' ? generateSimpleDocHash(`LAPKIN-TIM|${req.id}|${req.sign2}|VALID|${req.tahun}|${req.triwulan}`) : 'HASH-TIM';
    const hashUsr = typeof generateSimpleDocHash === 'function' ? generateSimpleDocHash(`LAPKIN-USR|${req.id}|${req.sign3}|${req.unit}|${req.tahun}|${req.triwulan}`) : 'HASH-USR';

    area.innerHTML = `
        <div class="space-y-6">
            <div class="flex justify-end no-print">
                <button onclick="window.print()" class="px-4 py-2 bg-primary-600 text-white rounded-xl text-xs font-bold shadow"><i class="fa-solid fa-print mr-1"></i>Cetak / Simpan PDF</button>
            </div>
            <div class="text-center border-b pb-4">
                <h2 class="text-lg font-black uppercase text-slate-900">LAPORAN CAPAIAN KINERJA</h2>
                <p class="text-xs font-bold text-slate-600">Politeknik Industri Petrokimia Banten — Tahun ${sanitizeHTML(req.tahun)} (${sanitizeHTML(req.triwulan)})</p>
            </div>
            <table class="w-full text-left border-collapse text-xs border">
                <thead class="bg-slate-100">
                    <tr>
                        <th class="p-2 border text-center">No</th>
                        <th class="p-2 border">Unit</th>
                        <th class="p-2 border">Indikator Kinerja</th>
                        <th class="p-2 border">Program & Uraian Pekerjaan</th>
                        <th class="p-2 border text-center">Target</th>
                        <th class="p-2 border text-center">Realisasi</th>
                        <th class="p-2 border text-center">Status</th>
                        <th class="p-2 border text-center">Status Validasi</th>
                    </tr>
                </thead>
                <tbody>
                    ${caps.map((c, i) => {
        const isTercapai = Number(c.realisasi || 0) >= Number(c.target || 0) && Number(c.realisasi || 0) > 0;
        return `
                        <tr>
                            <td class="p-2 border text-center">${i + 1}</td>
                            <td class="p-2 border">${sanitizeHTML(c.unit)}</td>
                            <td class="p-2 border font-bold">
                                ${sanitizeHTML(c.targetDirektur)}
                                <span class="block text-[10px] font-normal text-slate-500 mt-0.5">${c.isSupport ? '(Support - Tambahan)' : 'Indikator Utama'}</span>
                            </td>
                            <td class="p-2 border">${sanitizeHTML(c.program)}${c.uraianPekerjaan ? `<br><span class="text-[10px] text-slate-500">${sanitizeHTML(c.uraianPekerjaan)}</span>` : ''}</td>
                            <td class="p-2 border text-center">${c.target} ${c.satuan || '%'}</td>
                            <td class="p-2 border text-center font-bold text-emerald-700">${c.realisasi} ${c.satuan || '%'}</td>
                            <td class="p-2 border text-center font-bold ${isTercapai ? 'text-emerald-700' : 'text-rose-600'}">${isTercapai ? 'Tercapai' : 'Tidak Tercapai'}</td>
                            <td class="p-2 border text-center font-bold text-emerald-700">${c.status}</td>
                        </tr>
                        `;
    }).join('')}
                </tbody>
            </table>
            <div class="pt-6 grid grid-cols-3 gap-4 text-center text-xs">
                <div class="flex flex-col items-center">
                    <p class="mb-2">Menyetujui,<br><strong>Direktur</strong></p>
                    ${allValid ? `<div id="qrLapKinDir" class="p-1.5 bg-white border rounded my-1"></div><span class="text-[8px] font-mono text-slate-400 mb-1">${hashDir}</span>` : '<div class="h-16"></div>'}
                    <p class="font-bold underline">${sanitizeHTML(req.sign1)}</p>
                    ${req.sign1Nip ? `<p class="text-[11px]">NIP. ${sanitizeHTML(req.sign1Nip)}</p>` : ''}
                </div>
                <div class="flex flex-col items-center">
                    <p class="mb-2">Mengetahui,<br><strong>Ketua Tim Kerja</strong></p>
                    ${allValid ? `<div id="qrLapKinTim" class="p-1.5 bg-white border rounded my-1"></div><span class="text-[8px] font-mono text-slate-400 mb-1">${hashTim}</span>` : '<div class="h-16"></div>'}
                    <p class="font-bold underline">${sanitizeHTML(req.sign2)}</p>
                    ${req.sign2Nip ? `<p class="text-[11px]">NIP. ${sanitizeHTML(req.sign2Nip)}</p>` : ''}
                </div>
                <div class="flex flex-col items-center">
                    <p class="mb-2">Yang Membuat,<br><strong>Penyusun Laporan</strong></p>
                    ${allValid ? `<div id="qrLapKinUsr" class="p-1.5 bg-white border rounded my-1"></div><span class="text-[8px] font-mono text-slate-400 mb-1">${hashUsr}</span>` : '<div class="h-16"></div>'}
                    <p class="font-bold underline">${sanitizeHTML(req.sign3)}</p>
                    ${req.sign3Nip ? `<p class="text-[11px]">NIP. ${sanitizeHTML(req.sign3Nip)}</p>` : ''}
                </div>
            </div>
        </div>
    `;

    if (allValid && typeof QRCode !== 'undefined') {
        setTimeout(() => {
            const el1 = document.getElementById('qrLapKinDir');
            if (el1) new QRCode(el1, { text: `Dokumen ini sudah disetujui oleh Direktur: ${req.sign1} (NIP: ${req.sign1Nip}) pada periode ${req.triwulan} ${req.tahun}. Hash: ${hashDir}`, width: 74, height: 74 });
            const el2 = document.getElementById('qrLapKinTim');
            if (el2) new QRCode(el2, { text: `Dokumen ini sudah disetujui oleh Ketua Tim Kerja: ${req.sign2} (NIP: ${req.sign2Nip}). Hash: ${hashTim}`, width: 74, height: 74 });
            const el3 = document.getElementById('qrLapKinUsr');
            if (el3) new QRCode(el3, { text: `Dokumen ini dibuat dan disetujui oleh Penyusun Laporan: ${req.sign3} (NIP: ${req.sign3Nip}). Hash: ${hashUsr}`, width: 74, height: 74 });
        }, 80);
    }
    area.scrollIntoView({ behavior: 'smooth' });
};

window.openRequestSKPModal = function () {
    const modal = document.getElementById('reqSKPModal');
    if (!modal) return;
    if (typeof injectSignatureModeUI === 'function') injectSignatureModeUI('reqSKPModal', 'penyusun');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (typeof syncSelectedTimNip === 'function') syncSelectedTimNip('skpTimName', 'skpTimNip');
    window.populateReqSkpIndikatorOptions();
};

window.populateReqSkpIndikatorOptions = function () {
    const yr = String(document.getElementById('reqSkpTahun').value || '2025');
    const tw = String(document.getElementById('reqSkpTw').value || 'TW 1').trim().toUpperCase();
    const sel = document.getElementById('reqSkpCapaianId');
    if (!sel) return;

    let cascadedIndicatorsOnYear = [];
    if (currentUser.role === 'tim_kerja') {
        cascadedIndicatorsOnYear = (DB.cascadingDirektur || [])
            .filter(cd => String(cd.tahun || '2025') === yr && Array.isArray(cd.timKeys) && cd.timKeys.includes(currentUser.timKey))
            .map(cd => cd.target);
    } else if (currentUser.role === 'admin') {
        cascadedIndicatorsOnYear = (DB.cascadingDirektur || [])
            .filter(cd => String(cd.tahun || '2025') === yr)
            .map(cd => cd.target);
    } else if (SUB_UNIT_ROLES.includes(currentUser.role)) {
        const myKeyRole = `${currentUser.role}_${currentUser.unit}`;
        cascadedIndicatorsOnYear = (DB.cascadingUnit || [])
            .filter(cu => String(cu.tahun || '2025') === yr && cu.unit === currentUser.unit && Array.isArray(cu.subTargets) && (cu.subTargets.includes(currentUser.username) || cu.subTargets.includes(myKeyRole)))
            .map(cu => cu.targetDirektur);
    } else {
        cascadedIndicatorsOnYear = (DB.cascadingTim || [])
            .filter(ct => String(ct.tahun || '2025') === yr && Array.isArray(ct.unitTargets) && ct.unitTargets.includes(currentUser.unit))
            .map(ct => ct.targetDirektur);
    }

    cascadedIndicatorsOnYear = Array.from(new Set(cascadedIndicatorsOnYear));

    if (cascadedIndicatorsOnYear.length === 0) {
        sel.innerHTML = `<option value="">-- Belum ada indikator kinerja yang dicascading pada Tahun ${yr} --</option>`;
        return;
    }

    const matchingCaps = (DB.capaian || []).filter(c => {
        const matchYr = String(c.tahun || '2025') === yr;
        const matchTw = String(c.triwulan || '').trim().toUpperCase() === tw;
        const isCascaded = cascadedIndicatorsOnYear.includes(c.targetDirektur);
        if (!matchYr || !matchTw || !isCascaded) return false;
        if (currentUser.role === 'tim_kerja') return c.timKey === currentUser.timKey;
        if (currentUser.role === 'admin') return true;
        return c.inputByUsername === currentUser.username || c.unit === currentUser.unit;
    });

    if (matchingCaps.length > 0) {
        sel.innerHTML = matchingCaps.map(c => `
            <option value="${c.id}">${sanitizeHTML(c.targetDirektur)} — Target: ${c.target} ${c.satuan || '%'} | Realisasi: ${c.realisasi} ${c.satuan || '%'}</option>
        `).join('');
    } else {
        sel.innerHTML = cascadedIndicatorsOnYear.map(indName => `
            <option value="casc_${sanitizeHTML(indName)}">${sanitizeHTML(indName)} (Dicascading Tahun ${yr} - Belum ada realisasi ${tw})</option>
        `).join('');
    }
};

window.pushSkpWorkflowNotification = function (targetRole, targetUnit, targetTimKey, title, message) {
    if (!Array.isArray(DB.notifications)) DB.notifications = [];
    DB.notifications.unshift({
        id: 'notif_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        targetRole: targetRole || '',
        targetUnit: targetUnit || '',
        targetTimKey: targetTimKey || '',
        title: title,
        message: message,
        timestamp: new Date().toISOString(),
        readBy: []
    });
};

window.submitRequestSKP = async function (e) {
    e.preventDefault();
    const yr = document.getElementById('reqSkpTahun').value;
    const tw = document.getElementById('reqSkpTw').value;
    const capId = document.getElementById('reqSkpCapaianId').value;
    if (!capId) {
        showToast('Pilih indikator kinerja yang telah dicascading pada tahun tersebut terlebih dahulu!', 'error');
        return;
    }

    const sigModeEl = document.querySelector('input[name="skp_penyusun_sigMode"]:checked');
    const sigModePenyusun = sigModeEl ? sigModeEl.value : 'qr';
    let signaturePenyusun = null;
    if (sigModePenyusun === 'manual') {
        signaturePenyusun = (window._tempSigData && window._tempSigData['penyusun']) || null;
        if (!signaturePenyusun) {
            showToast('Anda memilih TTD manual. Silakan gambar tanda tangan Anda terlebih dahulu!', 'error');
            return;
        }
    }

    const isKetuaTim = currentUser.role === 'tim_kerja';
    const isSubUnit = typeof SUB_UNIT_ROLES !== 'undefined' && SUB_UNIT_ROLES.includes(currentUser.role);
    const capObj = (DB.capaian || []).find(c => String(c.id) === String(capId));
    const indikatorName = capObj ? capObj.targetDirektur : capId.replace('casc_', '');
    const cdObj = (DB.cascadingDirektur || []).find(cd => cd.target === indikatorName && String(cd.tahun || '2025') === String(yr));
    const targetValNum = capObj ? capObj.target : (cdObj && cdObj.targetVal !== undefined ? cdObj.targetVal : 100);
    const realValNum = capObj ? capObj.realisasi : 0;
    const satuanStr = capObj ? (capObj.satuan || '%') : (cdObj ? (cdObj.satuan || '%') : '%');

    let initialStatus = 'Menunggu Ketua Tim Kerja';
    if (isKetuaTim) initialStatus = 'Menunggu Direktur';
    else if (isSubUnit) initialStatus = 'Menunggu Ketua Unit';

    const kaUnitUser = (DB.users || []).find(u => u.role === 'ketua_unit' && u.unit === currentUser.unit);
    const dirSelEl = document.getElementById('skpDirName');
    const pejabatPenilaiName = dirSelEl ? dirSelEl.value.trim() : '';
    const pejabatPenilaiNip = document.getElementById('skpDirNip') ? document.getElementById('skpDirNip').value.trim() : '-';
    let pejabatPenilaiJabatan = 'Direktur';
    if (dirSelEl && dirSelEl.tagName === 'SELECT' && dirSelEl.options[dirSelEl.selectedIndex]) {
        pejabatPenilaiJabatan = dirSelEl.options[dirSelEl.selectedIndex].getAttribute('data-jabatan') || 'Direktur';
    }
    const pejabatPenilaiUser = (DB.users || []).find(u =>
        String(u.name || '').trim().toLowerCase() === pejabatPenilaiName.toLowerCase() ||
        (pejabatPenilaiNip && pejabatPenilaiNip !== '-' && String(u.nip || '').trim() === pejabatPenilaiNip)
    );
    const pejabatPenilaiUsername = pejabatPenilaiUser ? pejabatPenilaiUser.username : '';

    const newSkp = {
        id: 'skp_' + Date.now(),
        tahun: yr,
        triwulan: tw,
        capaianId: capObj ? capObj.id : null,
        indikator: indikatorName,
        targetNum: targetValNum,
        realisasiNum: realValNum,
        satuan: satuanStr,
        uraianKegiatan: capObj ? (capObj.uraianPekerjaan || capObj.program) : 'Melaksanakan program kerja sesuai target indikator yang dicascadingkan',
        linkBukti: capObj ? (capObj.linkBukti || '') : '',
        targetText: `Target output yang dihasilkan ${targetValNum} ${satuanStr}`,
        waktuPelaksanaan: `Pelaksanaan kegiatan selama 12 bulan yaitu bulan Januari sampai dengan Desember ${yr}`,
        hasilKegiatan: capObj ? `Hasil kegiatan yang dicapai adalah ${realValNum} ${satuanStr} (${capObj.program})` : `Realisasi capaian ${realValNum} ${satuanStr}`,
        permasalahan: capObj && capObj.permasalahan ? capObj.permasalahan : 'Tidak ada kendala signifikan',
        saranKetuaTim: capObj && capObj.rekomendasi ? capObj.rekomendasi : '-',
        saranKetuaUnit: '',
        requesterUsername: currentUser.username,
        requesterName: currentUser.name,
        requesterRole: currentUser.role,
        unit: currentUser.unit,
        timKey: currentUser.timKey || 'Akademik',
        isKetuaTimRequest: isKetuaTim,
        isSubUnitRequest: isSubUnit,
        kaUnitName: kaUnitUser ? kaUnitUser.name : '',
        kaUnitNip: kaUnitUser ? (kaUnitUser.nip || '-') : '-',
        tanggalKota: document.getElementById('reqSkpTanggalKota').value.trim(),
        dirName: pejabatPenilaiName,
        dirNip: pejabatPenilaiNip,
        pejabatPenilaiJabatan: pejabatPenilaiJabatan,
        pejabatPenilaiUsername: pejabatPenilaiUsername,
        timName: document.getElementById('skpTimName') ? document.getElementById('skpTimName').value.trim() : currentUser.name,
        timNip: document.getElementById('skpTimNip') ? document.getElementById('skpTimNip').value.trim() : (currentUser.nip || '-'),
        userName: document.getElementById('skpUserName').value.trim(),
        userNip: document.getElementById('skpUserNip').value.trim(),
        sigModePenyusun: sigModePenyusun,
        signaturePenyusun: signaturePenyusun,
        status: initialStatus,
        nilaiUnitKinerja: '',
        nilaiTimKinerja: isKetuaTim ? 'Sesuai Ekspektasi' : '',
        nilaiFinalKinerja: '',
        nilaiPerilakuDirektur: '',
        hashDirektur: '',
        hashKetuaTim: '',
        hashKetuaUnit: '',
        hashPenyusun: ''
    };

    DB.approvalSKP.push(newSkp);

    let targetEmailsSKP = [];
    if (isSubUnit) {
        window.pushSkpWorkflowNotification('ketua_unit', currentUser.unit, currentUser.timKey, 'Validasi SKP Bawahan', `${currentUser.name} mengajukan SKP (${tw} ${yr}) menunggu validasi Ketua Unit/Prodi.`);
        targetEmailsSKP = getEmailsByCriteria({ role: 'ketua_unit', unit: currentUser.unit });
    } else if (!isKetuaTim) {
        window.pushSkpWorkflowNotification('tim_kerja', '', currentUser.timKey, 'Validasi SKP Unit', `${currentUser.name} (${currentUser.unit}) mengajukan SKP (${tw} ${yr}) menunggu penilaian Ketua Tim Kerja.`);
        targetEmailsSKP = getEmailsByCriteria({ role: 'tim_kerja', timKey: currentUser.timKey });
    } else if (pejabatPenilaiJabatan !== 'Direktur') {
        const targetUnitPenilai = pejabatPenilaiUser ? pejabatPenilaiUser.unit : pejabatPenilaiJabatan;
        window.pushSkpWorkflowNotification('ketua_unit', targetUnitPenilai, '', `Persetujuan Final SKP (${pejabatPenilaiJabatan})`, `${currentUser.name} mengajukan SKP (${tw} ${yr}) menunggu keputusan ${pejabatPenilaiJabatan}.`);
        targetEmailsSKP = pejabatPenilaiUsername ? [pejabatPenilaiUsername] : getEmailsByCriteria({ role: 'ketua_unit', unit: targetUnitPenilai });
    } else {
        window.pushSkpWorkflowNotification('direktur', '', '', 'Persetujuan Final SKP', `Ketua Tim ${currentUser.timKey} mengajukan SKP (${tw} ${yr}) menunggu keputusan Direktur.`);
        targetEmailsSKP = getEmailsByCriteria({ role: 'direktur' });
    }

    if (targetEmailsSKP.length > 0 && typeof sendKijaroEmail === 'function') {
        sendKijaroEmail(
            targetEmailsSKP,
            `Permohonan Approval SKP (${tw} ${yr}) — ${currentUser.name}`,
            `<p>Yth. Bapak/Ibu Pimpinan,</p>
             <p>Terdapat pengajuan <strong>Approval Laporan SKP</strong> baru yang memerlukan tinjauan Anda:</p>
             <ul>
               <li><strong>Pemohon:</strong> ${sanitizeHTML(currentUser.name)} (${sanitizeHTML(currentUser.unit || '-')})</li>
               <li><strong>Periode:</strong> ${sanitizeHTML(tw)} Tahun ${sanitizeHTML(yr)}</li>
               <li><strong>Indikator:</strong> ${sanitizeHTML(indikatorName)}</li>
               <li><strong>Status Saat Ini:</strong> ${sanitizeHTML(initialStatus)}</li>
             </ul>
             <p>Silakan masuk ke sistem Ki-Jaro pada menu <strong>Ekspor & Download PDF</strong> untuk melakukan penilaian/validasi.</p>`
        );
    }

    window._tempSigData = window._tempSigData || {};
    window._tempSigData['penyusun'] = null;

    if (typeof recordAuditLog === 'function') {
        recordAuditLog('Request SKP', 'Laporan SKP', `${currentUser.name} mengajukan SKP indikator "${indikatorName}" (${tw} ${yr}) -> ${initialStatus}`);
    }
    await saveToMySQL();
    document.getElementById('reqSKPModal').classList.add('hidden');
    showToast(`Request Approval SKP berhasil diajukan (${initialStatus})!`);
    if (typeof renderLaporanView === 'function') renderLaporanView(document.getElementById('mainContent'));
};

window.openAssessSKPUnitModal = function (skpId) {
    const skp = (DB.approvalSKP || []).find(x => x.id === skpId);
    if (!skp) return;
    document.getElementById('assessSkpUnitId').value = skpId;
    document.getElementById('assessSkpUnitRating').value = skp.nilaiUnitKinerja || 'Sesuai Ekspektasi';
    document.getElementById('assessSkpUnitNote').value = skp.saranKetuaUnit || '';

    const infoBox = document.getElementById('assessSkpUnitInfoBox');
    if (infoBox) {
        infoBox.innerHTML = `
            <div class="grid grid-cols-2 gap-2 border-b pb-2">
                <div>
                    <span class="text-[10px] text-slate-500 block">Nama Staf / Dosen / Tendik Pemohon:</span>
                    <strong class="text-slate-900">${sanitizeHTML(skp.requesterName)} (${sanitizeHTML(skp.unit || '-')})</strong>
                </div>
                <div>
                    <span class="text-[10px] text-slate-500 block">Periode SKP:</span>
                    <strong class="text-teal-700">${sanitizeHTML(skp.triwulan)} — Tahun ${sanitizeHTML(skp.tahun)}</strong>
                </div>
            </div>
            <div>
                <span class="text-[10px] text-slate-500 block">Nama Indikator Kinerja:</span>
                <strong class="text-slate-900">${sanitizeHTML(skp.indikator)}</strong>
            </div>
            <div class="grid grid-cols-2 gap-2 bg-white p-2.5 rounded-lg border">
                <div>
                    <span class="text-[10px] text-slate-500 block">Target Indikator:</span>
                    <strong class="text-blue-700 text-sm">${skp.targetNum} ${sanitizeHTML(skp.satuan || '%')}</strong>
                </div>
                <div>
                    <span class="text-[10px] text-slate-500 block">Realisasi Capaian:</span>
                    <strong class="text-emerald-700 text-sm">${skp.realisasiNum} ${sanitizeHTML(skp.satuan || '%')}</strong>
                </div>
            </div>
        `;
    }

    const modal = document.getElementById('assessSkpUnitModal');
    if (typeof injectSignatureModeUI === 'function') injectSignatureModeUI('assessSkpUnitModal', 'ketuaUnit');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
};

window.submitAssessSKPUnit = async function (decision) {
    const skpId = document.getElementById('assessSkpUnitId').value;
    const skp = (DB.approvalSKP || []).find(x => x.id === skpId);
    if (!skp) return;

    if (decision === 'Ditolak') {
        skp.status = 'Ditolak';
        window.pushSkpWorkflowNotification('', skp.unit, skp.timKey, 'SKP Ditolak Ketua Unit', `Pengajuan SKP "${skp.indikator}" milik ${skp.requesterName} ditolak oleh Ketua Unit/Prodi.`);
    } else {
        const sigModeEl = document.querySelector('input[name="skp_ketuaUnit_sigMode"]:checked');
        const sigMode = sigModeEl ? sigModeEl.value : 'qr';
        skp.sigModeKetuaUnit = sigMode;

        if (sigMode === 'manual') {
            const dataUrl = (window._tempSigData && window._tempSigData['ketuaUnit']) || null;
            if (!dataUrl) {
                showToast('Anda memilih TTD manual. Silakan gambar tanda tangan terlebih dahulu!', 'error');
                return;
            }
            skp.signatureKetuaUnit = dataUrl;
        } else {
            skp.signatureKetuaUnit = null;
        }

        skp.kaUnitName = currentUser.name;
        skp.kaUnitNip = currentUser.nip || '-';
        skp.nilaiUnitKinerja = document.getElementById('assessSkpUnitRating').value;
        skp.saranKetuaUnit = document.getElementById('assessSkpUnitNote').value.trim();
        skp.status = 'Menunggu Ketua Tim Kerja';

        window.pushSkpWorkflowNotification('tim_kerja', '', skp.timKey, 'Validasi SKP Lanjutan', `SKP ${skp.requesterName} (${skp.unit}) telah diverifikasi Ketua Unit dan menunggu penilaian Ketua Tim Kerja.`);
    }

    window._tempSigData = window._tempSigData || {};
    window._tempSigData['ketuaUnit'] = null;

    if (typeof recordAuditLog === 'function') {
        recordAuditLog('Validasi SKP Ketua Unit', 'Laporan SKP', `Ketua Unit (${currentUser.name}) memvalidasi SKP ${skp.requesterName} -> ${skp.status}`);
    }
    await saveToMySQL();
    document.getElementById('assessSkpUnitModal').classList.add('hidden');
    showToast(`Status SKP diperbarui menjadi: ${skp.status}`);
    if (typeof renderLaporanView === 'function') renderLaporanView(document.getElementById('mainContent'));
};

window.openAssessSKPTimModal = function (skpId) {
    const skp = (DB.approvalSKP || []).find(x => x.id === skpId);
    if (!skp) return;
    document.getElementById('assessSkpTimId').value = skpId;
    document.getElementById('assessSkpTimRating').value = skp.nilaiTimKinerja || 'Sesuai Ekspektasi';
    document.getElementById('assessSkpTimNote').value = skp.saranKetuaTim !== '-' ? skp.saranKetuaTim : '';

    const capObj = skp.capaianId
        ? (DB.capaian || []).find(c => String(c.id) === String(skp.capaianId))
        : (DB.capaian || []).find(c => c.unit === skp.unit && c.targetDirektur === skp.indikator && String(c.tahun || '2025') === String(skp.tahun || '2025'));
    const ctObj = (DB.cascadingTim || []).find(ct => ct.targetDirektur === skp.indikator && String(ct.tahun || '2025') === String(skp.tahun || '2025') && (!skp.timKey || ct.timKey === skp.timKey));
    const cdObj = (DB.cascadingDirektur || []).find(cd => cd.target === skp.indikator && String(cd.tahun || '2025') === String(skp.tahun || '2025'));
    const ikObj = (DB.renstraIndikatorKinerja || []).find(ik => ik.namaIndikator === skp.indikator);

    const targetVal = skp.targetNum !== undefined ? skp.targetNum : (capObj ? capObj.target : (cdObj && cdObj.targetVal !== undefined ? cdObj.targetVal : 100));
    const realVal = skp.realisasiNum !== undefined ? skp.realisasiNum : (capObj ? capObj.realisasi : 0);
    const satuanStr = skp.satuan || (capObj ? capObj.satuan : (cdObj ? cdObj.satuan : '%')) || '%';

    const rk = (ctObj && ctObj.rangeKinerja) ? ctObj.rangeKinerja : ((cdObj && cdObj.rangeKinerja) ? cdObj.rangeKinerja : ((ikObj && ikObj.rangeKinerja) ? ikObj.rangeKinerja : { tidakMencapai: '< 100%', mencapai: '100%', melebihi: '> 100%' }));

    const infoBox = document.getElementById('assessSkpTimInfoBox');
    if (infoBox) {
        infoBox.innerHTML = `
            <div class="grid grid-cols-2 gap-2 border-b pb-2">
                <div>
                    <span class="text-[10px] text-slate-500 block">Nama Ketua Unit / Pemohon:</span>
                    <strong class="text-slate-900">${sanitizeHTML(skp.requesterName)} (${sanitizeHTML(skp.unit || '-')})</strong>
                </div>
                <div>
                    <span class="text-[10px] text-slate-500 block">Periode SKP:</span>
                    <strong class="text-primary-700">${sanitizeHTML(skp.triwulan)} — Tahun ${sanitizeHTML(skp.tahun)}</strong>
                </div>
            </div>
            <div>
                <span class="text-[10px] text-slate-500 block">Nama Indikator Kinerja:</span>
                <strong class="text-slate-900">${sanitizeHTML(skp.indikator)}</strong>
            </div>
            <div class="grid grid-cols-2 gap-2 bg-white p-2.5 rounded-lg border">
                <div>
                    <span class="text-[10px] text-slate-500 block">Target Indikator:</span>
                    <strong class="text-blue-700 text-sm">${targetVal} ${sanitizeHTML(satuanStr)}</strong>
                </div>
                <div>
                    <span class="text-[10px] text-slate-500 block">Realisasi Capaian:</span>
                    <strong class="text-emerald-700 text-sm">${realVal} ${sanitizeHTML(satuanStr)}</strong>
                </div>
            </div>
            <div class="bg-indigo-50/80 p-2.5 rounded-lg border border-indigo-200 space-y-1">
                <span class="text-[10px] font-bold text-indigo-950 uppercase block"><i class="fa-solid fa-scale-balanced mr-1"></i>Panduan Range Ekspektasi Kinerja (Hasil Input Cascading):</span>
                <div class="grid grid-cols-3 gap-1.5 text-[11px] pt-1">
                    <div class="p-1.5 bg-white rounded border border-rose-200 text-center">
                        <span class="block text-[9px] font-bold text-rose-700">Di Bawah Ekspektasi</span>
                        <strong class="text-slate-800">${sanitizeHTML(rk.tidakMencapai)}</strong>
                    </div>
                    <div class="p-1.5 bg-white rounded border border-emerald-200 text-center">
                        <span class="block text-[9px] font-bold text-emerald-700">Sesuai Ekspektasi</span>
                        <strong class="text-slate-800">${sanitizeHTML(rk.mencapai)}</strong>
                    </div>
                    <div class="p-1.5 bg-white rounded border border-blue-200 text-center">
                        <span class="block text-[9px] font-bold text-blue-700">Di Atas Ekspektasi</span>
                        <strong class="text-slate-800">${sanitizeHTML(rk.melebihi)}</strong>
                    </div>
                </div>
            </div>
        `;
    }

    const modal = document.getElementById('assessSkpTimModal');
    if (typeof injectSignatureModeUI === 'function') injectSignatureModeUI('assessSkpTimModal', 'ketuaTim');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
};

window.submitAssessSKPTim = async function (decision) {
    const skpId = document.getElementById('assessSkpTimId').value;
    const skp = (DB.approvalSKP || []).find(x => x.id === skpId);
    if (!skp) return;

    if (decision === 'Ditolak') {
        skp.status = 'Ditolak';
    } else {
        const sigModeEl = document.querySelector('input[name="skp_ketuaTim_sigMode"]:checked');
        const sigMode = sigModeEl ? sigModeEl.value : 'qr';
        skp.sigModeKetuaTim = sigMode;

        if (sigMode === 'manual') {
            const dataUrl = (window._tempSigData && window._tempSigData['ketuaTim']) || null;
            if (!dataUrl) {
                showToast('Anda memilih TTD manual. Silakan gambar tanda tangan terlebih dahulu!', 'error');
                return;
            }
            skp.signatureKetuaTim = dataUrl;
        } else {
            skp.signatureKetuaTim = null;
        }

        skp.nilaiTimKinerja = document.getElementById('assessSkpTimRating').value;
        skp.saranKetuaTim = document.getElementById('assessSkpTimNote').value.trim() || 'Dilanjutkan dan ditingkatkan pada periode berikutnya';
        skp.status = 'Menunggu Direktur';

        const jabatanFinal = skp.pejabatPenilaiJabatan || 'Direktur';
        if (jabatanFinal !== 'Direktur') {
            const penilaiObj = (DB.users || []).find(u => u.username === skp.pejabatPenilaiUsername || String(u.name || '').trim().toLowerCase() === String(skp.dirName || '').trim().toLowerCase());
            const unitPenilai = penilaiObj ? penilaiObj.unit : jabatanFinal;
            window.pushSkpWorkflowNotification('ketua_unit', unitPenilai, '', `Persetujuan Final SKP (${jabatanFinal})`, `SKP ${skp.requesterName} (${skp.unit}) telah dinilai Ketua Tim Kerja dan menunggu persetujuan final ${jabatanFinal}.`);
        } else {
            window.pushSkpWorkflowNotification('direktur', '', '', 'Persetujuan Final SKP', `SKP ${skp.requesterName} (${skp.unit}) telah dinilai Ketua Tim Kerja dan menunggu persetujuan final Direktur.`);
        }
    }

    window._tempSigData = window._tempSigData || {};
    window._tempSigData['ketuaTim'] = null;

    if (typeof recordAuditLog === 'function') {
        recordAuditLog('Validasi SKP Tahap 1', 'Laporan SKP', `Ketua Tim Kerja menilai SKP ${skp.requesterName}: ${skp.nilaiTimKinerja} (${skp.status})`);
    }
    await saveToMySQL();
    document.getElementById('assessSkpTimModal').classList.add('hidden');
    showToast(`Status SKP diperbarui menjadi: ${skp.status}`);
    if (typeof renderLaporanView === 'function') renderLaporanView(document.getElementById('mainContent'));
};

window.canUserFinalAssessSKP = function (skp) {
    if (!skp || !currentUser) return false;
    const roles = typeof getUserRoles === 'function' ? getUserRoles(currentUser) : [currentUser.role];
    if (roles.includes('admin')) return true;

    const jabatan = String(skp.pejabatPenilaiJabatan || 'Direktur').trim();
    if (jabatan === 'Direktur') {
        return roles.includes('direktur');
    }
    if (skp.pejabatPenilaiUsername && String(currentUser.username || '').toLowerCase() === String(skp.pejabatPenilaiUsername).toLowerCase()) {
        return true;
    }
    if (skp.dirName && String(currentUser.name || '').trim().toLowerCase() === String(skp.dirName || '').trim().toLowerCase()) {
        return true;
    }
    const uUnit = String(currentUser.unit || '').toLowerCase();
    if (roles.includes('ketua_unit')) {
        if (jabatan.toLowerCase().includes('akademik') && uUnit.includes('akademik')) return true;
        if (jabatan.toLowerCase().includes('umum') && uUnit.includes('umum')) return true;
    }
    return false;
};

window.openAssessSKPDirModal = function (skpId) {
    const skp = (DB.approvalSKP || []).find(x => x.id === skpId);
    if (!skp) return;
    document.getElementById('assessSkpDirId').value = skpId;

    const capObj = skp.capaianId
        ? (DB.capaian || []).find(c => String(c.id) === String(skp.capaianId))
        : (DB.capaian || []).find(c => c.unit === skp.unit && c.targetDirektur === skp.indikator && String(c.tahun || '2025') === String(skp.tahun || '2025'));
    const cdObj = (DB.cascadingDirektur || []).find(cd => cd.target === skp.indikator && String(cd.tahun || '2025') === String(skp.tahun || '2025'))
        || (DB.cascadingDirektur || []).find(cd => cd.target === skp.indikator);
    const ctObj = (DB.cascadingTim || []).find(ct => ct.targetDirektur === skp.indikator && String(ct.tahun || '2025') === String(skp.tahun || '2025') && (!skp.timKey || ct.timKey === skp.timKey));
    const ikObj = (DB.renstraIndikatorKinerja || []).find(ik => ik.namaIndikator === skp.indikator);

    const targetVal = Number(skp.targetNum !== undefined ? skp.targetNum : (capObj ? capObj.target : (cdObj && cdObj.targetVal !== undefined ? cdObj.targetVal : 100))) || 100;
    const realVal = Number(skp.realisasiNum !== undefined ? skp.realisasiNum : (capObj ? capObj.realisasi : 0)) || 0;
    const satuanStr = skp.satuan || (capObj ? capObj.satuan : (cdObj ? cdObj.satuan : '%')) || '%';

    const rkDir = (cdObj && cdObj.rangeKinerja) ? cdObj.rangeKinerja : ((ctObj && ctObj.rangeKinerja) ? ctObj.rangeKinerja : ((ikObj && ikObj.rangeKinerja) ? ikObj.rangeKinerja : { tidakMencapai: '< 100%', mencapai: '100%', melebihi: '> 100%' }));

    let layakPredikat = 'Sesuai Ekspektasi';
    let layakColor = 'bg-emerald-100 text-emerald-800 border-emerald-300';
    if (realVal < targetVal) {
        layakPredikat = 'Di Bawah Ekspektasi';
        layakColor = 'bg-rose-100 text-rose-800 border-rose-300';
    } else if (realVal > targetVal) {
        layakPredikat = 'Di Atas Ekspektasi';
        layakColor = 'bg-blue-100 text-blue-800 border-blue-300';
    }

    document.getElementById('assessSkpDirRating').value = skp.nilaiFinalKinerja || skp.nilaiTimKinerja || layakPredikat;
    document.getElementById('assessSkpDirNote').value = skp.catatanDirektur || '';

    const infoBox = document.getElementById('assessSkpDirInfoBox');
    if (infoBox) {
        infoBox.innerHTML = `
            <div class="grid grid-cols-2 gap-2 border-b pb-2">
                <div>
                    <span class="text-[10px] text-slate-500 block">Nama Pejabat / Unit Pemohon:</span>
                    <strong class="text-slate-900">${sanitizeHTML(skp.requesterName)} (${sanitizeHTML(skp.unit || '-')})</strong>
                </div>
                <div>
                    <span class="text-[10px] text-slate-500 block">Penilaian Ketua Tim Kerja:</span>
                    <strong class="text-blue-700">${sanitizeHTML(skp.nilaiTimKinerja || 'Langsung ke Direktur')}</strong>
                </div>
            </div>
            <div>
                <span class="text-[10px] text-slate-500 block">Nama Indikator Kinerja (${sanitizeHTML(skp.triwulan)} - ${sanitizeHTML(skp.tahun)}):</span>
                <strong class="text-slate-900">${sanitizeHTML(skp.indikator)}</strong>
            </div>
            <div class="grid grid-cols-3 gap-2 bg-white p-2.5 rounded-lg border">
                <div>
                    <span class="text-[10px] text-slate-500 block">Target:</span>
                    <strong class="text-blue-700 text-sm">${targetVal} ${sanitizeHTML(satuanStr)}</strong>
                </div>
                <div>
                    <span class="text-[10px] text-slate-500 block">Hasil Didapat:</span>
                    <strong class="text-emerald-700 text-sm">${realVal} ${sanitizeHTML(satuanStr)}</strong>
                </div>
                <div>
                    <span class="text-[10px] text-slate-500 block">Layak Dapat:</span>
                    <span class="inline-block mt-0.5 px-2 py-0.5 rounded border text-[10px] font-extrabold ${layakColor}">${layakPredikat}</span>
                </div>
            </div>
            <div class="bg-blue-50/80 p-2.5 rounded-lg border border-blue-200 space-y-1">
                <span class="text-[10px] font-bold text-blue-950 uppercase block"><i class="fa-solid fa-gauge-high mr-1"></i>Panduan Ekspektasi Penilaian Indikator:</span>
                <div class="grid grid-cols-3 gap-1.5 text-[11px] pt-1">
                    <div class="p-1.5 bg-white rounded border border-rose-200 text-center">
                        <span class="block text-[9px] font-bold text-rose-700">Di Bawah Ekspektasi</span>
                        <strong class="text-slate-800">${sanitizeHTML(rkDir.tidakMencapai)}</strong>
                    </div>
                    <div class="p-1.5 bg-white rounded border border-emerald-200 text-center">
                        <span class="block text-[9px] font-bold text-emerald-700">Sesuai Ekspektasi</span>
                        <strong class="text-slate-800">${sanitizeHTML(rkDir.mencapai)}</strong>
                    </div>
                    <div class="p-1.5 bg-white rounded border border-blue-200 text-center">
                        <span class="block text-[9px] font-bold text-blue-700">Di Atas Ekspektasi</span>
                        <strong class="text-slate-800">${sanitizeHTML(rkDir.melebihi)}</strong>
                    </div>
                </div>
            </div>
        `;
    }

    const modal = document.getElementById('assessSkpDirModal');
    if (modal) {
        const titleEl = modal.querySelector('h3');
        if (titleEl) {
            const jabModal = skp.pejabatPenilaiJabatan || 'Direktur';
            titleEl.innerText = `Keputusan Final Penilaian SKP (${jabModal})`;
        }
        if (typeof injectSignatureModeUI === 'function') injectSignatureModeUI('assessSkpDirModal', 'direktur');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
};

window.submitAssessSKPDir = async function (decision) {
    const skpId = document.getElementById('assessSkpDirId').value;
    const skp = (DB.approvalSKP || []).find(x => x.id === skpId);
    if (!skp) return;

    if (decision === 'Ditolak') {
        skp.status = 'Ditolak';
    } else {
        const sigModeEl = document.querySelector('input[name="skp_direktur_sigMode"]:checked');
        const sigMode = sigModeEl ? sigModeEl.value : 'qr';
        skp.sigModeDirektur = sigMode;

        if (sigMode === 'manual') {
            const dataUrl = (window._tempSigData && window._tempSigData['direktur']) || null;
            if (!dataUrl) {
                showToast('Anda memilih TTD manual. Silakan gambar tanda tangan terlebih dahulu!', 'error');
                return;
            }
            skp.signatureDirektur = dataUrl;
        } else {
            skp.signatureDirektur = null;
        }

        skp.nilaiFinalKinerja = document.getElementById('assessSkpDirRating').value;
        skp.nilaiPerilakuDirektur = '';
        skp.catatanDirektur = document.getElementById('assessSkpDirNote').value.trim();
        skp.status = 'Disetujui';

        const timestamp = new Date().toISOString();
        const hashFn = typeof generateSimpleDocHash === 'function' ? generateSimpleDocHash : (s => 'H-' + Math.abs(Array.from(s).reduce((a, b) => ((a << 5) - a) + b.charCodeAt(0), 0)));
        skp.hashDirektur = hashFn(`DIR|${skp.id}|${skp.dirName}|${skp.dirNip}|${skp.nilaiFinalKinerja}|${timestamp}`);
        skp.hashKetuaTim = hashFn(`TIM|${skp.id}|${skp.timName}|${skp.timNip}|${skp.nilaiTimKinerja}|${timestamp}`);
        skp.hashPenyusun = hashFn(`USR|${skp.id}|${skp.userName}|${skp.userNip}|${skp.indikator}|${timestamp}`);

        const jabatanPenilaiFinal = skp.pejabatPenilaiJabatan || 'Direktur';
        window.pushSkpWorkflowNotification('', skp.unit, skp.timKey, 'SKP Disetujui Final', `Laporan SKP indikator "${skp.indikator}" milik ${skp.requesterName} telah disetujui final oleh ${jabatanPenilaiFinal} (${currentUser.name}) dan siap dicetak.`);
    }

    window._tempSigData = window._tempSigData || {};
    window._tempSigData['direktur'] = null;

    const jabatanLogFinal = skp.pejabatPenilaiJabatan || 'Direktur';
    if (typeof recordAuditLog === 'function') {
        recordAuditLog(`Persetujuan Final SKP (${jabatanLogFinal})`, 'Laporan SKP', `${jabatanLogFinal} (${currentUser.name}) menyetujui final SKP ${skp.requesterName} (Capaian Kinerja: ${skp.nilaiFinalKinerja})`);
    }
    await saveToMySQL();
    document.getElementById('assessSkpDirModal').classList.add('hidden');
    showToast(`SKP ${skp.status}! QR Code Hash Digital telah diterbitkan.`);
    if (typeof renderLaporanView === 'function') renderLaporanView(document.getElementById('mainContent'));
};

window.previewAndPrintSKP = function (skpId) {
    const skp = (DB.approvalSKP || []).find(x => x.id === skpId);
    if (!skp || skp.status !== 'Disetujui') {
        showToast('SKP belum disetujui final oleh Direktur!', 'error');
        return;
    }

    const area = document.getElementById('printableArea');
    if (!area) return;

    const getWaktuPelaksanaanTriwulan = (twStr, thnStr) => {
        const t = String(twStr || '').toUpperCase().trim();
        const y = String(thnStr || '2025').trim();
        if (t.includes('1')) return `Pelaksanaan kegiatan selama 3 bulan yaitu bulan Januari sampai dengan Maret ${y}`;
        if (t.includes('2')) return `Pelaksanaan kegiatan selama 3 bulan yaitu bulan April sampai dengan Juni ${y}`;
        if (t.includes('3')) return `Pelaksanaan kegiatan selama 3 bulan yaitu bulan Juli sampai dengan September ${y}`;
        if (t.includes('4')) return `Pelaksanaan kegiatan selama 3 bulan yaitu bulan Oktober sampai dengan Desember ${y}`;
        return `Pelaksanaan kegiatan selama 12 bulan yaitu bulan Januari sampai dengan Desember ${y}`;
    };
    const waktuPelaksanaanDisplay = getWaktuPelaksanaanTriwulan(skp.triwulan, skp.tahun);

    const twRomawi = String(skp.triwulan || '').includes('1') ? 'I' : String(skp.triwulan || '').includes('2') ? 'II' : String(skp.triwulan || '').includes('3') ? 'III' : String(skp.triwulan || '').includes('4') ? 'IV' : 'I - IV';
    const totalTextLength = (skp.indikator || '').length + (skp.uraianKegiatan || '').length + (skp.hasilKegiatan || '').length + (skp.permasalahan || '').length + (skp.saranKetuaTim || '').length;
    const useTwoPages = totalTextLength > 1100;

    area.innerHTML = `
        <div class="space-y-4 text-slate-900 font-serif">
            <div class="flex items-center justify-between border-b pb-4 no-print font-sans">
                <div class="flex items-center space-x-2">
                    <span class="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold"><i class="fa-solid fa-shield-check mr-1"></i>Terverifikasi & Disetujui Final</span>
                    <span class="text-xs text-slate-500">Capaian Kinerja: <strong>${sanitizeHTML(skp.nilaiFinalKinerja)}</strong></span>
                </div>
                <button onclick="window.print()" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow flex items-center space-x-2">
                    <i class="fa-solid fa-print"></i><span>Cetak / Download SKP (PDF)</span>
                </button>
            </div>

            <div class="${useTwoPages ? 'skp-page-break pb-6 mb-6 border-b border-dashed border-slate-200' : ''} space-y-3">
                <div class="text-center space-y-0.5">
                    <h2 class="text-base font-bold uppercase tracking-wide">LAPORAN PELAKSANAAN KEGIATAN</h2>
                    <h3 class="text-base font-bold uppercase tracking-wide">SASARAN KERJA PEGAWAI</h3>
                    <p class="text-sm font-bold">TAHUN ${sanitizeHTML(skp.tahun)} — Triwulan ${twRomawi}</p>
                </div>

                <table class="w-full skp-borderless-table text-xs">
                    <tbody>
                        <tr class="font-bold"><td class="py-1 pr-2 w-8 text-left align-top">I.</td><td class="py-1 uppercase">NAMA INDIKATOR KINERJA</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5 font-semibold">${sanitizeHTML(skp.indikator)}</td></tr>

                        <tr class="font-bold"><td class="py-1 pr-2 text-left align-top">II.</td><td class="py-1 uppercase">URAIAN KEGIATAN</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5">Kegiatan yang dilakukan adalah sebagai berikut:<br>${sanitizeHTML(skp.uraianKegiatan)}</td></tr>

                        <tr class="font-bold"><td class="py-1 pr-2 text-left align-top">III.</td><td class="py-1 uppercase">TARGET KINERJA</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5">${sanitizeHTML(skp.targetText)}</td></tr>

                        <tr class="font-bold"><td class="py-1 pr-2 text-left align-top">IV.</td><td class="py-1 uppercase">WAKTU PELAKSANAAN</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5">${sanitizeHTML(waktuPelaksanaanDisplay)}</td></tr>

                        <tr class="font-bold"><td class="py-1 pr-2 text-left align-top">V.</td><td class="py-1 uppercase">HASIL KEGIATAN/PEKERJAAN</td></tr>
                        <tr>
                            <td class="pb-1.5"></td>
                            <td class="pb-1.5">
                                ${sanitizeHTML(skp.hasilKegiatan || '-')}<br>
                                ${(() => {
            let linkUrl = skp.linkBukti;
            if (!linkUrl && skp.capaianId) {
                const capTmp = (DB.capaian || []).find(c => String(c.id) === String(skp.capaianId));
                if (capTmp && capTmp.linkBukti) linkUrl = capTmp.linkBukti;
            }
            if (!linkUrl) return '';
            return `<span class="block my-1">Link Bukti Kinerja: <a href="${sanitizeHTML(linkUrl)}" target="_blank" class="text-blue-700 underline break-all">${sanitizeHTML(linkUrl)}</a></span>`;
        })()}
                                <span class="font-bold text-emerald-800">Predikat Capaian Kinerja: ${sanitizeHTML(skp.nilaiFinalKinerja || 'Sesuai Ekspektasi')}</span>
                            </td>
                        </tr>
                    </tbody>
                </table>

                ${useTwoPages ? `<div class="text-right text-[11px] font-bold text-slate-500 pt-2">Halaman 1 dari 2</div>` : ''}
            </div>

            <div class="space-y-4">
                <table class="w-full skp-borderless-table text-xs">
                    <tbody>
                        <tr class="font-bold"><td class="py-1 pr-2 w-8 text-left align-top">VI.</td><td class="py-1 uppercase">PERMASALAHAN YANG DIHADAPI</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5">${sanitizeHTML(skp.permasalahan)}</td></tr>

                        <tr class="font-bold"><td class="py-1 pr-2 text-left align-top">VII.</td><td class="py-1 uppercase">SARAN DAN TINDAK LANJUT</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5">${sanitizeHTML(skp.saranKetuaTim)}${skp.catatanDirektur ? `<br><strong>Arahan ${sanitizeHTML(skp.pejabatPenilaiJabatan || 'Pejabat Penilai')}:</strong> ${sanitizeHTML(skp.catatanDirektur)}` : ''}</td></tr>
                    </tbody>
                </table>

                <div class="pt-2">
                    <div class="text-right text-xs mb-1 pr-4">${sanitizeHTML(skp.tanggalKota)}</div>
                    <div class="grid ${skp.isKetuaTimRequest ? 'grid-cols-2' : 'grid-cols-3'} gap-4 text-xs text-center">
                        <div class="flex flex-col items-center">
                            <p class="font-semibold">Yang membuat,</p>
                            <p class="font-bold mb-1">${skp.isKetuaTimRequest ? 'Ketua Tim Kerja' : 'Penyusun Laporan'}</p>
                            <div id="qrSignPenyusun" class="p-1 bg-white rounded-lg my-1"></div>
                            <span class="text-[8px] font-mono text-slate-500 mb-0.5">${sanitizeHTML(skp.hashPenyusun)}</span>
                            <p class="font-bold underline">${sanitizeHTML(skp.userName)}</p>
                            <p>NIP. ${sanitizeHTML(skp.userNip)}</p>
                        </div>
                        ${!skp.isKetuaTimRequest ? `
                        <div class="flex flex-col items-center">
                            <p class="font-semibold">Mengetahui,</p>
                            <p class="font-bold mb-1">Ketua Tim Kerja</p>
                            <div id="qrSignKetuaTim" class="p-1 bg-white rounded-lg my-1"></div>
                            <span class="text-[8px] font-mono text-slate-500 mb-0.5">${sanitizeHTML(skp.hashKetuaTim)}</span>
                            <p class="font-bold underline">${sanitizeHTML(skp.timName)}</p>
                            <p>NIP. ${sanitizeHTML(skp.timNip)}</p>
                        </div>
                        ` : ''}
                        <div class="flex flex-col items-center">
                            <p class="font-semibold">Menyetujui,</p>
                            <p class="font-bold mb-1">${sanitizeHTML(skp.pejabatPenilaiJabatan || 'Direktur')}</p>
                            <div id="qrSignDirektur" class="p-1 bg-white rounded-lg my-1"></div>
                            <span class="text-[8px] font-mono text-slate-500 mb-0.5">${sanitizeHTML(skp.hashDirektur)}</span>
                            <p class="font-bold underline">${sanitizeHTML(skp.dirName)}</p>
                            <p>NIP. ${sanitizeHTML(skp.dirNip)}</p>
                        </div>
                    </div>
                </div>
                <div class="text-right text-[11px] font-bold text-slate-500 pt-2">
                    ${useTwoPages ? 'Halaman 2 dari 2' : 'Halaman 1 dari 1'}
                </div>
            </div>
        </div>
    `;

    setTimeout(() => {
        const renderSig = (elId, modeKey, sigData, qrText, altLabel) => {
            const el = document.getElementById(elId);
            if (!el) return;
            el.innerHTML = '';
            if (modeKey === 'manual' && sigData) {
                const img = document.createElement('img');
                img.src = sigData;
                img.className = 'max-h-[75px] mx-auto';
                img.alt = altLabel;
                el.appendChild(img);
            } else if (typeof QRCode !== 'undefined') {
                new QRCode(el, { text: qrText, width: 75, height: 75, correctLevel: QRCode.CorrectLevel.L });
            }
        };

        renderSig(
            'qrSignDirektur',
            skp.sigModeDirektur || 'qr',
            skp.signatureDirektur,
            `VALIDASI ${(skp.pejabatPenilaiJabatan || 'DIREKTUR').toUpperCase()}: ${skp.dirName || '-'} | NIP: ${skp.dirNip || '-'} | Periode: ${skp.triwulan} ${skp.tahun} | Hasil: ${skp.nilaiFinalKinerja || 'Sesuai Ekspektasi'} | Hash: ${skp.hashDirektur || '-'}`,
            `Tanda tangan ${skp.pejabatPenilaiJabatan || 'Pejabat Penilai'}`
        );

        renderSig(
            'qrSignKetuaTim',
            skp.sigModeKetuaTim || 'qr',
            skp.signatureKetuaTim,
            `VALIDASI TIM KERJA: ${skp.timName || '-'} | NIP: ${skp.timNip || '-'} | Hash: ${skp.hashKetuaTim || '-'}`,
            'Tanda tangan Ketua Tim'
        );

        renderSig(
            'qrSignPenyusun',
            skp.sigModePenyusun || 'qr',
            skp.signaturePenyusun,
            `PENYUSUN LAPORAN: ${skp.userName || skp.requesterName || '-'} | NIP: ${skp.userNip || '-'} | Indikator: ${skp.indikator || '-'} | Hash: ${skp.hashPenyusun || '-'}`,
            'Tanda tangan Penyusun'
        );
    }, 120);
    area.scrollIntoView({ behavior: 'smooth' });
};

window.currentActiveLaporanType = window.currentActiveLaporanType || 'kinerja';
window.openLaporanModal = function (type) {
    currentActiveLaporanType = type;
    const modal = document.getElementById('laporanPopupModal');
    const titleEl = document.getElementById('modalLaporanHeaderTitle');
    const headingEl = document.getElementById('docHeadingTitle');

    if (type === 'skp') {
        const isTimValid = (DB.capaian || []).some(c => c.status === 'Valid');
        if (!isTimValid && currentUser.role === 'ketua_unit') {
            showToast('Laporan SKP baru dapat dicetak setelah indikator kinerja divalidasi (Valid) oleh Ketua Tim Kerja!', 'error');
            return;
        }
        if (titleEl) titleEl.innerText = 'Pratinjau Laporan SKP (Sasaran Kinerja Pegawai)';
        if (headingEl) headingEl.innerText = 'SASARAN KINERJA PEGAWAI (SKP) TAHUNAN';
    } else {
        if (titleEl) titleEl.innerText = 'Pratinjau Laporan Kinerja Institusi';
        if (headingEl) headingEl.innerText = 'LAPORAN CAPAIAN KINERJA INSTITUSI';
    }

    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    }
    window.refreshLiveLaporanContent();
};

window.closeLaporanModal = function () {
    const modal = document.getElementById('laporanPopupModal');
    if (modal) {
        modal.classList.remove('flex');
        modal.classList.add('hidden');
    }
};

window.refreshLiveLaporanContent = function () {
    const peri = document.getElementById('liveFilterPeriode') ? document.getElementById('liveFilterPeriode').value : 'Semua';
    const thn = document.getElementById('liveFilterTahun') ? document.getElementById('liveFilterTahun').value : '2025';
    const subHeading = document.getElementById('docSubHeadingMeta');
    if (subHeading) subHeading.innerText = `Periode: ${peri} | Tahun: ${thn} | Unit: ${sanitizeHTML(currentUser.unit)}`;

    const container = document.getElementById('liveLaporanTableContainer');
    if (!container) return;

    const isKaUnit = currentUser.role === 'ketua_unit';
    const isTim = currentUser.role === 'tim_kerja';

    let list = (DB.capaian || []).filter(c => c.status === 'Valid' && String(c.tahun || '2025') === String(thn));
    if (peri !== 'Semua') {
        list = list.filter(c => (c.triwulan || '').trim().toUpperCase() === peri.trim().toUpperCase());
    }
    if (isKaUnit) {
        list = list.filter(c => c.unit === currentUser.unit);
    } else if (isTim) {
        list = list.filter(c => c.timKey === currentUser.timKey);
    }

    if (currentActiveLaporanType === 'skp') {
        container.innerHTML = `
            <table class="w-full text-left border-collapse text-xs">
                <thead class="bg-slate-100 text-slate-800 font-bold border">
                    <tr>
                        <th class="p-2.5 border text-center w-10">No</th>
                        <th class="p-2.5 border">Rencana Hasil Kerja Atasan / Unit</th>
                        <th class="p-2.5 border">Rencana Hasil Kerja (Program & Uraian)</th>
                        <th class="p-2.5 border text-center">Aspek</th>
                        <th class="p-2.5 border text-center">IKU / Target</th>
                        <th class="p-2.5 border text-center">Realisasi</th>
                        <th class="p-2.5 border text-center">Ekspektasi Kinerja</th>
                    </tr>
                </thead>
                <tbody class="divide-y">
                    ${list.length === 0 ? '<tr><td colspan="7" class="p-6 text-center text-slate-400 border">Belum ada data capaian tervalidasi pada filter ini.</td></tr>' : list.map((c, i) => {
            const targetVal = Number(c.target) || 100;
            const realVal = Number(c.realisasi) || 0;
            const capaianPct = targetVal > 0 ? (realVal / targetVal) * 100 : 0;
            const predikat = capaianPct >= 100 ? 'Mencapai / Melebihi Ekspektasi' : 'Belum Mencapai Ekspektasi';
            return `
                        <tr>
                            <td class="p-2.5 border text-center font-semibold">${i + 1}</td>
                            <td class="p-2.5 border font-semibold text-primary-800">${sanitizeHTML(c.targetDirektur)}</td>
                            <td class="p-2.5 border font-bold text-slate-900">${sanitizeHTML(c.program)}<br><span class="text-[10px] text-slate-500 font-normal">${sanitizeHTML(c.uraianPekerjaan || '-')}</span></td>
                            <td class="p-2.5 border text-center">Kuantitas / Kualitas</td>
                            <td class="p-2.5 border text-center font-bold">${c.target} ${c.satuan || '%'}</td>
                            <td class="p-2.5 border text-center font-bold text-emerald-700">${c.realisasi}</td>
                            <td class="p-2.5 border text-center font-bold ${capaianPct >= 100 ? 'text-emerald-700' : 'text-rose-700'}">${predikat}</td>
                        </tr>
                        `;
        }).join('')}
                </tbody>
            </table>
        `;
    } else {
        container.innerHTML = `
            <table class="w-full text-left border-collapse text-xs">
                <thead class="bg-slate-100 text-slate-800 font-bold border">
                    <tr>
                        <th class="p-2.5 border text-center w-10">No</th>
                        <th class="p-2.5 border">Unit / Prodi</th>
                        <th class="p-2.5 border text-center">Kategori</th>
                        <th class="p-2.5 border">Indikator Kinerja Utama</th>
                        <th class="p-2.5 border text-center">Target</th>
                        <th class="p-2.5 border text-center">Satuan</th>
                        <th class="p-2.5 border text-center">Realisasi</th>
                        <th class="p-2.5 border text-center">Status</th>
                        <th class="p-2.5 border text-center">Efektivitas</th>
                        <th class="p-2.5 border text-center">Efisiensi</th>
                    </tr>
                </thead>
                <tbody class="divide-y">
                    ${list.length === 0 ? '<tr><td colspan="10" class="p-6 text-center text-slate-400 border">Belum ada data tervalidasi pada filter ini.</td></tr>' : list.map((c, i) => {
            const targetVal = Number(c.target) || 100;
            const realVal = Number(c.realisasi) || 0;
            const isTercapai = realVal >= targetVal;
            const isEfektif = isTercapai;
            const isEfisien = true;

            const cdObj = (DB.cascadingDirektur || []).find(cd => cd.target === c.targetDirektur && String(cd.tahun || '2025') === String(c.tahun || '2025'))
                || (DB.cascadingDirektur || []).find(cd => cd.target === c.targetDirektur);
            const ctObj = (DB.cascadingTim || []).find(x => x.targetDirektur === c.targetDirektur && String(x.tahun || '2025') === String(c.tahun || '2025') && Array.isArray(x.unitTargets) && x.unitTargets.includes(c.unit));
            const isUtama = (cdObj && ctObj && typeof isTimUtamaInDir === 'function' && typeof isUnitUtamaInTim === 'function')
                ? (isTimUtamaInDir(cdObj, ctObj.timKey) && isUnitUtamaInTim(ctObj, c.unit))
                : (ctObj && typeof isUnitUtamaInTim === 'function' ? isUnitUtamaInTim(ctObj, c.unit) : false);

            return `
                        <tr>
                            <td class="p-2.5 border text-center font-semibold">${i + 1}</td>
                            <td class="p-2.5 border font-semibold text-slate-800">${sanitizeHTML(c.unit)}</td>
                            <td class="p-2.5 border text-center"><span class="px-2 py-0.5 rounded font-bold text-[10px] ${isUtama ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-700'}">${isUtama ? 'Utama' : 'Support'}</span></td>
                            <td class="p-2.5 border font-semibold text-primary-700">${sanitizeHTML(c.targetDirektur)}</td>
                            <td class="p-2.5 border text-center font-semibold">${c.target}</td>
                            <td class="p-2.5 border text-center">${c.satuan || '%'}</td>
                            <td class="p-2.5 border text-center font-bold text-emerald-700">${c.realisasi}</td>
                            <td class="p-2.5 border text-center"><span class="font-bold ${isTercapai ? 'text-emerald-700' : 'text-rose-700'}">${isTercapai ? 'Tercapai' : 'Tidak Tercapai'}</span></td>
                            <td class="p-2.5 border text-center"><span class="font-bold ${isEfektif ? 'text-emerald-700' : 'text-rose-700'}">${isEfektif ? 'Efektif' : 'Tidak Efektif'}</span></td>
                            <td class="p-2.5 border text-center"><span class="font-bold ${isEfisien ? 'text-emerald-700' : 'text-rose-700'}">${isEfisien ? 'Efisien' : 'Tidak Efisien'}</span></td>
                        </tr>
                        `;
        }).join('')}
                </tbody>
            </table>
        `;
    }
};

window.openExportCapaianCsvModal = function () {
    const modal = document.getElementById('exportCapaianCsvModal');
    if (modal) { modal.classList.remove('hidden'); modal.classList.add('flex'); }
};

window.closeExportCapaianCsvModal = function () {
    const modal = document.getElementById('exportCapaianCsvModal');
    if (modal) { modal.classList.remove('flex'); modal.classList.add('hidden'); }
};

window.triggerPrintPDF = function () {
    const periode = document.getElementById('printPeriode').value;
    document.getElementById('printPeriodeTitle').innerText = `Periode: ${periode} | Unit: ${currentUser.unit}`;

    document.getElementById('lblJabatan1').innerText = document.getElementById('customJabatan1').value;
    document.getElementById('lblNama1').innerText = document.getElementById('customNama1').value;
    document.getElementById('lblJabatan2').innerText = document.getElementById('customJabatan2').value;
    document.getElementById('lblNama2').innerText = document.getElementById('customNama2').value;
    document.getElementById('lblJabatan3').innerText = document.getElementById('customJabatan3').value;
    document.getElementById('lblNama3').innerText = document.getElementById('customNama3').value;

    const isKaUnit = currentUser.role === 'ketua_unit';
    const isTim = currentUser.role === 'tim_kerja';

    let validCapaian = (DB.capaian || []).filter(c => c.status === 'Valid');
    if (periode !== 'Semua') {
        validCapaian = validCapaian.filter(c => c.triwulan === periode);
    }
    if (isKaUnit) {
        validCapaian = validCapaian.filter(c => c.unit === currentUser.unit);
    } else if (isTim) {
        validCapaian = validCapaian.filter(c => c.timKey === currentUser.timKey);
    }

    const tbody = document.getElementById('printTableBody');
    tbody.innerHTML = validCapaian.length === 0 ? '<tr><td colspan="11" class="p-4 text-center text-slate-400 border">Belum ada data tervalidasi untuk periode ini</td></tr>' : validCapaian.map((c, idx) => {
        const tahun = String(c.tahun || '2025');
        const ikObj = (DB.renstraIndikatorKinerja || []).find(ik => ik.namaIndikator === c.targetDirektur);
        const skObj = ikObj ? (DB.renstraSasaranKinerja || []).find(sk => sk.id === ikObj.sasaranKinerjaId) : null;
        const sasaranKinerjaText = skObj ? skObj.sasaranKinerja : '-';
        const targetVal = Number(c.target) || 100;
        const realVal = Number(c.realisasi) || 0;
        const pOutput = targetVal > 0 ? (realVal / targetVal) * 100 : 0;
        const isTercapai = realVal >= targetVal;

        const cdObj = (DB.cascadingDirektur || []).find(cd => cd.target === c.targetDirektur && String(cd.tahun || '2025') === tahun) || (DB.cascadingDirektur || []).find(cd => cd.target === c.targetDirektur);
        const ctObj = (DB.cascadingTim || []).find(x => x.targetDirektur === c.targetDirektur && String(x.tahun || '2025') === tahun && Array.isArray(x.unitTargets) && x.unitTargets.includes(c.unit)) || (DB.cascadingTim || []).find(x => x.targetDirektur === c.targetDirektur && Array.isArray(x.unitTargets) && x.unitTargets.includes(c.unit));
        const isUtama = (cdObj && ctObj && typeof isTimUtamaInDir === 'function' && typeof isUnitUtamaInTim === 'function')
            ? (isTimUtamaInDir(cdObj, ctObj.timKey) && isUnitUtamaInTim(ctObj, c.unit))
            : (ctObj && typeof isUnitUtamaInTim === 'function' ? isUnitUtamaInTim(ctObj, c.unit) : false);

        const paguVal = ikObj ? (Number(ikObj['anggaran' + tahun]) || 100000000) : 100000000;
        const subRa = (DB.realisasiAnggaranAdmin || []).filter(ra => ikObj && ra.indikatorId === ikObj.id && String(ra.tahun) === tahun);
        const realAnggaranVal = subRa.reduce((a, b) => a + Number(b.realisasiAnggaran || 0), 0);
        const pAnggaran = paguVal > 0 ? (realAnggaranVal / paguVal) * 100 : 0;

        const isEfektif = pOutput >= 100;
        const isEfisien = pAnggaran <= pOutput;

        return `
        <tr>
            <td class="p-2 border text-center font-semibold">${idx + 1}</td>
            <td class="p-2 border font-semibold text-slate-800">${c.unit || '-'}</td>
            <td class="p-2 border text-center font-bold ${isUtama ? 'text-blue-700' : 'text-slate-600'}">${isUtama ? 'Utama' : 'Support'}</td>
            <td class="p-2 border">${sasaranKinerjaText}</td>
            <td class="p-2 border font-semibold text-primary-700">${c.targetDirektur}</td>
            <td class="p-2 border text-center font-semibold">${c.target}</td>
            <td class="p-2 border text-center">${c.satuan || '%'}</td>
            <td class="p-2 border text-center font-bold text-emerald-700">${c.realisasi}</td>
            <td class="p-2 border text-center"><span class="font-bold ${isTercapai ? 'text-emerald-700' : 'text-rose-700'}">${isTercapai ? 'Tercapai' : 'Tidak Tercapai'}</span></td>
            <td class="p-2 border text-center"><span class="font-bold ${isEfektif ? 'text-emerald-700' : 'text-rose-700'}">${isEfektif ? 'Efektif' : 'Tidak Efektif'}</span></td>
            <td class="p-2 border text-center"><span class="font-bold ${isEfisien ? 'text-emerald-700' : 'text-rose-700'}">${isEfisien ? 'Efisien' : 'Tidak Efisien'}</span></td>
        </tr>
        `;
    }).join('');

    window.print();
};

window.downloadCSV = function () {
    const headers = [
        'Nomor', 'Tahun', 'Periode', 'Tim Kerja', 'Unit / Prodi', 'Kategori',
        'Tujuan Kemenperin', 'Sasaran BPSDMI', 'Sasaran Kinerja', 'Indikator Kinerja Utama',
        'Program Kerja Intervensi', 'Target', 'Realisasi', 'Satuan', '% Capaian Output',
        'Status Ketercapaian', 'Pagu Anggaran (Rp)', 'Realisasi Anggaran (Rp)', 'Efektivitas',
        'Efisiensi', 'Permasalahan', 'Link Bukti Kinerja', 'Status Validasi',
        'Arahan / Rekomendasi', 'Penyesuaian', 'Status Tindak Lanjut', 'Link Bukti Tindak Lanjut'
    ];

    let cols = [];
    for (let i = 1; i <= 27; i++) {
        const chk = document.getElementById(`cap_csv_${i}`);
        if (chk && chk.checked) cols.push(i - 1);
    }

    if (cols.length === 0) {
        showToast('Pilih minimal 1 kolom untuk didownload!', 'error');
        return;
    }

    const csvRows = [cols.map(idx => `"${headers[idx]}"`).join(',')];

    (DB.capaian || []).forEach((c, index) => {
        const tahun = String(c.tahun || '2025');
        const ikObj = (DB.renstraIndikatorKinerja || []).find(ik => ik.namaIndikator === c.targetDirektur);
        const skObj = ikObj ? (DB.renstraSasaranKinerja || []).find(sk => sk.id === ikObj.sasaranKinerjaId) : null;
        const bpObj = skObj ? (DB.renstraBPSDMI || []).find(bp => bp.id === skObj.bpsdmiId) : null;
        const tkObj = bpObj ? (DB.renstraTujuanKemenperin || []).find(tk => tk.id === bpObj.tujuanKemenperinId) : null;

        const cdObj = (DB.cascadingDirektur || []).find(cd => cd.target === c.targetDirektur && String(cd.tahun || '2025') === tahun) || (DB.cascadingDirektur || []).find(cd => cd.target === c.targetDirektur);
        const ctObj = (DB.cascadingTim || []).find(x => x.targetDirektur === c.targetDirektur && String(x.tahun || '2025') === tahun && x.unitTargets.includes(c.unit)) || (DB.cascadingTim || []).find(x => x.targetDirektur === c.targetDirektur && x.unitTargets.includes(c.unit));
        const isUtama = (cdObj && ctObj && typeof isTimUtamaInDir === 'function' && typeof isUnitUtamaInTim === 'function')
            ? (isTimUtamaInDir(cdObj, ctObj.timKey) && isUnitUtamaInTim(ctObj, c.unit))
            : (ctObj && typeof isUnitUtamaInTim === 'function' ? isUnitUtamaInTim(ctObj, c.unit) : false);

        const targetVal = Number(c.target) || 100;
        const realVal = Number(c.realisasi) || 0;
        const pOutput = targetVal > 0 ? ((realVal / targetVal) * 100).toFixed(2) : 0;
        const isTercapai = realVal >= targetVal ? 'Tercapai' : 'Tidak Tercapai';

        const paguVal = ikObj ? (Number(ikObj['anggaran' + tahun]) || 100000000) : 100000000;
        const subRa = (DB.realisasiAnggaranAdmin || []).filter(ra => ikObj && ra.indikatorId === ikObj.id && String(ra.tahun) === tahun);
        const realAnggaranVal = subRa.reduce((a, b) => a + Number(b.realisasiAnggaran || 0), 0);
        const pAnggaran = paguVal > 0 ? (realAnggaranVal / paguVal) * 100 : 0;

        const efektifStr = Number(pOutput) >= 100 ? 'Efektif' : 'Tidak Efektif';
        const efisienStr = pAnggaran <= Number(pOutput) ? 'Efisien' : 'Tidak Efisien';

        const rowData = [
            index + 1,
            tahun,
            c.triwulan || '-',
            c.timKey || '-',
            c.unit || '-',
            isUtama ? 'Utama' : 'Support',
            tkObj ? tkObj.sasaran : '-',
            bpObj ? bpObj.sasaran : '-',
            skObj ? skObj.sasaranKinerja : '-',
            c.targetDirektur || '-',
            c.program || '-',
            targetVal,
            realVal,
            c.satuan || '%',
            pOutput + '%',
            isTercapai,
            paguVal,
            realAnggaranVal,
            efektifStr,
            efisienStr,
            c.permasalahan || '-',
            c.linkBukti || '-',
            c.status || '-',
            c.rekomendasi || '-',
            Array.isArray(c.penyesuaian) ? c.penyesuaian.join('; ') : '-',
            c.statusTindakLanjut || '-',
            c.linkBuktiTindakLanjut || '-'
        ];

        const selectedRow = cols.map(idx => `"${String(rowData[idx]).replace(/"/g, '""')}"`);
        csvRows.push(selectedRow.join(','));
    });

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', 'laporan_lengkap_ki_jaro.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.closeExportCapaianCsvModal();
    showToast('File CSV berhasil diunduh!');
};

// =========================================================================
// CETAK SKP KHUSUS DIREKTUR & RIWAYAT LOG MONITORING
// =========================================================================
window._dirManualSigHasStroke = false;
window._dirSkpLogPage = 1;
window._dirSkpLogPageSize = 3;

window.initDirManualSigPad = function () {
    const canvas = document.getElementById('dirDirectSigCanvas');
    if (!canvas || canvas.dataset.bound === '1') return;
    canvas.dataset.bound = '1';
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    let drawing = false;
    const getPos = (ev) => {
        const rect = canvas.getBoundingClientRect();
        const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
        const clientY = ev.touches ? ev.touches[0].clientY : ev.clientY;
        return {
            x: (clientX - rect.left) * (canvas.width / rect.width),
            y: (clientY - rect.top) * (canvas.height / rect.height)
        };
    };

    const startDraw = (ev) => {
        drawing = true;
        window._dirManualSigHasStroke = true;
        const p = getPos(ev);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
    };
    const moveDraw = (ev) => {
        if (!drawing) return;
        if (ev.cancelable) ev.preventDefault();
        const p = getPos(ev);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
    };
    const endDraw = () => { drawing = false; };

    canvas.addEventListener('mousedown', startDraw);
    canvas.addEventListener('mousemove', moveDraw);
    window.addEventListener('mouseup', endDraw);
    canvas.addEventListener('touchstart', startDraw, { passive: false });
    canvas.addEventListener('touchmove', moveDraw, { passive: false });
    canvas.addEventListener('touchend', endDraw);
};

window.clearDirManualSigPad = function () {
    const canvas = document.getElementById('dirDirectSigCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    window._dirManualSigHasStroke = false;
};

window.getDirekturIndicatorsByYear = function (yr) {
    const y = String(yr || '2025');
    const dirList = (DB.cascadingDirektur || []).filter(cd => String(cd.tahun || '2025') === y);
    const renstraList = (DB.renstraIndikatorKinerja || []);
    let items = [];

    if (dirList.length > 0) {
        items = dirList.map(cd => ({
            nama: cd.target,
            target: cd.targetVal !== undefined ? cd.targetVal : 100,
            satuan: cd.satuan || '%'
        }));
    }
    renstraList.forEach(ik => {
        if (ik.namaIndikator && !items.some(x => x.nama.trim().toLowerCase() === ik.namaIndikator.trim().toLowerCase())) {
            items.push({
                nama: ik.namaIndikator,
                target: ik['target' + y] !== undefined ? ik['target' + y] : 100,
                satuan: ik.satuan || '%'
            });
        }
    });

    const uniqueMap = new Map();
    items.forEach(it => {
        if (it.nama && !uniqueMap.has(it.nama)) uniqueMap.set(it.nama, it);
    });
    return Array.from(uniqueMap.values());
};

window.populateDirDirectSkpIndicators = function () {
    const yrEl = document.getElementById('dirDirectSkpTahun');
    const selEl = document.getElementById('dirDirectSkpIndikator');
    if (!yrEl || !selEl) return;
    const yr = String(yrEl.value || '2025');
    const uniqueItems = window.getDirekturIndicatorsByYear(yr);

    if (uniqueItems.length === 0) {
        selEl.innerHTML = `<option value="">-- Belum ada indikator kinerja Direktur pada Tahun ${yr} --</option>`;
        return;
    }

    selEl.innerHTML = uniqueItems.map(it => `
        <option value="${sanitizeHTML(it.nama)}" data-target="${it.target}" data-satuan="${sanitizeHTML(it.satuan)}">
            ${sanitizeHTML(it.nama)} (Target: ${it.target} ${sanitizeHTML(it.satuan)})
        </option>
    `).join('');
};

window.setDirSkpLogPage = function (page) {
    window._dirSkpLogPage = Math.max(1, Number(page) || 1);
    window.renderDirekturSkpMonitoringTable();
};

window.setDirSkpLogPageSize = function (size) {
    window._dirSkpLogPageSize = Math.max(1, Number(size) || 3);
    window._dirSkpLogPage = 1;
    window.renderDirekturSkpMonitoringTable();
};

window.renderDirekturSkpMonitoringTable = function () {
    const cont = document.getElementById('dirDirectSkpMonitoringContainer');
    if (!cont) return;
    if (!Array.isArray(DB.direkturSkpLogs)) DB.direkturSkpLogs = [];

    const yrEl = document.getElementById('dirDirectSkpTahun');
    const yr = yrEl ? String(yrEl.value || '2025') : '2025';
    const indicators = window.getDirekturIndicatorsByYear(yr);
    const logsYear = DB.direkturSkpLogs.filter(l => String(l.tahun) === yr);
    const isAdmin = currentUser && (getUserRoles(currentUser).includes('admin'));

    const checkReported = (indName, twCode) => logsYear.some(l =>
        String(l.indikator || '').trim().toLowerCase() === String(indName || '').trim().toLowerCase() &&
        String(l.triwulan || '').trim().toUpperCase() === twCode.toUpperCase()
    );

    const periodColumns = [
        { code: 'TW 1', label: 'TW 1' },
        { code: 'TW 2', label: 'TW 2' },
        { code: 'TW 3', label: 'TW 3' },
        { code: 'TW 4', label: 'TW 4' },
        { code: 'SEMUA', label: 'Semua TW' }
    ];

    const totalInd = indicators.length;
    const twSummary = periodColumns.map(p => ({
        label: p.label,
        doneCount: indicators.filter(it => checkReported(it.nama, p.code)).length,
        totalInd
    }));

    const sortedLogs = logsYear.slice().reverse();
    const pageSize = window._dirSkpLogPageSize || 3;
    const totalLogs = sortedLogs.length;
    const totalPages = Math.max(1, Math.ceil(totalLogs / pageSize));
    if (window._dirSkpLogPage > totalPages) window._dirSkpLogPage = totalPages;
    const currentPage = window._dirSkpLogPage;
    const startIdx = (currentPage - 1) * pageSize;
    const pagedLogs = sortedLogs.slice(startIdx, startIdx + pageSize);

    cont.innerHTML = `
        <div class="space-y-3">
            <div class="grid grid-cols-5 gap-1.5 text-center">
                ${twSummary.map(s => `
                    <div class="p-2 rounded-xl border ${s.totalInd > 0 && s.doneCount === s.totalInd ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'}">
                        <span class="block text-[9px] font-bold text-slate-500 truncate">${s.label}</span>
                        <strong class="text-xs ${s.doneCount > 0 ? 'text-emerald-700' : 'text-slate-700'}">${s.doneCount}/${s.totalInd}</strong>
                    </div>
                `).join('')}
            </div>

            <div class="overflow-x-auto max-h-44 overflow-y-auto border rounded-xl">
                <table class="w-full text-left border-collapse text-[11px]">
                    <thead class="bg-slate-50 text-slate-700 font-bold border-b sticky top-0">
                        <tr>
                            <th class="p-2">Indikator Direktur (${yr})</th>
                            <th class="p-1.5 text-center">TW 1</th>
                            <th class="p-1.5 text-center">TW 2</th>
                            <th class="p-1.5 text-center">TW 3</th>
                            <th class="p-1.5 text-center">TW 4</th>
                            <th class="p-1.5 text-center whitespace-nowrap">Semua TW</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y">
                        ${indicators.length === 0 ? `<tr><td colspan="6" class="p-4 text-center text-slate-400">Belum ada indikator pada tahun ${yr}.</td></tr>` : indicators.map(it => `
                            <tr class="hover:bg-slate-50">
                                <td class="p-2 font-semibold text-slate-800">${sanitizeHTML(it.nama)}</td>
                                ${periodColumns.map(p => {
        const ok = checkReported(it.nama, p.code);
        return `<td class="p-1.5 text-center">${ok
            ? '<span class="px-1.5 py-0.5 bg-emerald-100 text-emerald-700 rounded font-bold text-[10px]">Sudah</span>'
            : '<span class="px-1.5 py-0.5 bg-rose-50 text-rose-600 rounded font-semibold text-[10px]">Belum</span>'}</td>`;
    }).join('')}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
        <div class="space-y-2 pt-1 flex flex-col justify-between">
            <div class="flex items-center justify-between gap-2">
                <p class="text-[11px] font-bold text-slate-700 uppercase">Riwayat Log Cetakan SKP Direktur (${totalLogs})</p>
                <div class="flex items-center gap-1.5 text-[10px] text-slate-600">
                    <span>Tampil:</span>
                    <select onchange="setDirSkpLogPageSize(this.value)" class="px-1.5 py-0.5 bg-slate-50 border border-slate-300 rounded font-bold text-slate-700">
                        ${[3, 5, 10, 20].map(sz => `<option value="${sz}" ${pageSize === sz ? 'selected' : ''}>${sz}</option>`).join('')}
                    </select>
                </div>
            </div>

            <div class="overflow-x-auto max-h-40 overflow-y-auto border rounded-xl">
                <table class="w-full text-left border-collapse text-[11px]">
                    <thead class="bg-slate-50 text-slate-700 font-bold border-b sticky top-0">
                        <tr>
                            <th class="p-2">Indikator & Periode</th>
                            <th class="p-2 text-center">Waktu Cetak</th>
                            <th class="p-2 text-center">Aksi</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y">
                        ${pagedLogs.length === 0 ? `<tr><td colspan="3" class="p-4 text-center text-slate-400 italic">Belum ada riwayat cetak SKP Direktur pada tahun ${yr}.</td></tr>` : pagedLogs.map(log => `
                            <tr class="hover:bg-slate-50">
                                <td class="p-2">
                                    <span class="font-bold text-slate-800 block line-clamp-1" title="${sanitizeHTML(log.indikator)}">${sanitizeHTML(log.indikator)}</span>
                                    <span class="text-[10px] text-indigo-700 font-semibold">${sanitizeHTML(log.triwulan)} ${sanitizeHTML(log.tahun)}</span>
                                </td>
                                <td class="p-2 text-center text-[10px] text-slate-500 whitespace-nowrap">${sanitizeHTML(log.printedAtLabel || '-')}</td>
                                <td class="p-2 text-center space-x-1 whitespace-nowrap">
                                    <button type="button" onclick="reprintDirekturSkpFromLog('${log.id}')" class="px-2 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded font-bold text-[10px]" title="Pratinjau & Cetak Ulang"><i class="fa-solid fa-print"></i></button>
                                    ${isAdmin ? `<button type="button" onclick="deleteDirekturSkpLog('${log.id}')" class="px-2 py-1 bg-rose-100 hover:bg-rose-200 text-rose-700 rounded font-bold text-[10px]" title="Hapus Log"><i class="fa-solid fa-trash"></i></button>` : ''}
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>

            <div class="flex items-center justify-between pt-1 text-[10px] text-slate-600">
                <span>Menampilkan <strong>${totalLogs === 0 ? 0 : startIdx + 1}–${Math.min(startIdx + pageSize, totalLogs)}</strong> dari <strong>${totalLogs}</strong> log</span>
                <div class="flex items-center space-x-1">
                    <button type="button" onclick="setDirSkpLogPage(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''} class="px-2 py-1 rounded border font-bold ${currentPage <= 1 ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white hover:bg-slate-100 text-slate-700'}">
                        <i class="fa-solid fa-chevron-left"></i>
                    </button>
                    <span class="px-2 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded font-bold">Hal ${currentPage} / ${totalPages}</span>
                    <button type="button" onclick="setDirSkpLogPage(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''} class="px-2 py-1 rounded border font-bold ${currentPage >= totalPages ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white hover:bg-slate-100 text-slate-700'}">
                        <i class="fa-solid fa-chevron-right"></i>
                    </button>
                </div>
            </div>
        </div>
    `;
};

window.deleteDirekturSkpLog = async function (logId) {
    if (!confirm('Hapus riwayat log cetak SKP Direktur ini?')) return;
    DB.direkturSkpLogs = (DB.direkturSkpLogs || []).filter(x => String(x.id) !== String(logId));
    await saveToMySQL();
    window.renderDirekturSkpMonitoringTable();
    showToast('Log cetak SKP Direktur berhasil dihapus.', 'info');
};

window.reprintDirekturSkpFromLog = function (logId) {
    const log = (DB.direkturSkpLogs || []).find(x => String(x.id) === String(logId));
    if (!log) return;
    window.renderDirekturSkpDocument(log);
};

window.renderDirekturSkpDocument = function (docData) {
    const previewBox = document.getElementById('printableArea') || document.getElementById('dirDirectSkpPreviewArea');
    if (!previewBox) return;

    const tUpper = String(docData.triwulan || '').toUpperCase().trim();
    let waktuPelaksanaanDisplay = `Pelaksanaan kegiatan selama 12 bulan yaitu bulan Januari sampai dengan Desember ${docData.tahun}`;
    let twRomawi = 'I - IV';
    if (tUpper.includes('1')) {
        waktuPelaksanaanDisplay = `Pelaksanaan kegiatan selama 3 bulan yaitu bulan Januari sampai dengan Maret ${docData.tahun}`;
        twRomawi = 'I';
    } else if (tUpper.includes('2')) {
        waktuPelaksanaanDisplay = `Pelaksanaan kegiatan selama 3 bulan yaitu bulan April sampai dengan Juni ${docData.tahun}`;
        twRomawi = 'II';
    } else if (tUpper.includes('3')) {
        waktuPelaksanaanDisplay = `Pelaksanaan kegiatan selama 3 bulan yaitu bulan Juli sampai dengan September ${docData.tahun}`;
        twRomawi = 'III';
    } else if (tUpper.includes('4')) {
        waktuPelaksanaanDisplay = `Pelaksanaan kegiatan selama 3 bulan yaitu bulan Oktober sampai dengan Desember ${docData.tahun}`;
        twRomawi = 'IV';
    }

    previewBox.classList.remove('hidden');
    previewBox.innerHTML = `
        <div class="space-y-4 text-slate-900 font-serif">
            <div class="flex items-center justify-between border-b pb-3 no-print font-sans">
                <span class="px-3 py-1 bg-indigo-100 text-indigo-800 rounded-full text-xs font-bold">
                    <i class="fa-solid fa-file-signature mr-1"></i>Pratinjau SKP Direktur Siap Cetak (Tersimpan di Log Monitoring)
                </span>
                <button type="button" onclick="printDirectDirekturSKP()" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow flex items-center space-x-2">
                    <i class="fa-solid fa-print"></i><span>Cetak / Download SKP Direktur (PDF)</span>
                </button>
            </div>

            <div id="dirDirectSkpPrintSheet" class="space-y-3 p-4 sm:p-6 bg-white">
                <div class="text-center space-y-0.5">
                    <h2 class="text-base font-bold uppercase tracking-wide">LAPORAN PELAKSANAAN KEGIATAN</h2>
                    <h3 class="text-base font-bold uppercase tracking-wide">SASARAN KERJA PEGAWAI</h3>
                    <p class="text-sm font-bold">TAHUN ${sanitizeHTML(docData.tahun)} — ${docData.triwulan === 'Semua' ? 'Triwulan I - IV (Tahunan)' : 'Triwulan ' + twRomawi}</p>
                </div>

                <table class="w-full skp-borderless-table text-xs">
                    <tbody>
                        <tr class="font-bold"><td class="py-1 pr-2 w-8 text-left align-top">I.</td><td class="py-1 uppercase">NAMA INDIKATOR KINERJA</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5 font-semibold">${sanitizeHTML(docData.indikator)}</td></tr>

                        <tr class="font-bold"><td class="py-1 pr-2 text-left align-top">II.</td><td class="py-1 uppercase">URAIAN KEGIATAN</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5">Kegiatan yang dilakukan adalah sebagai berikut:<br>${sanitizeHTML(docData.uraianKegiatan)}</td></tr>

                        <tr class="font-bold"><td class="py-1 pr-2 text-left align-top">III.</td><td class="py-1 uppercase">TARGET KINERJA</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5">Target output yang dihasilkan ${docData.targetVal} ${sanitizeHTML(docData.satuan)}</td></tr>

                        <tr class="font-bold"><td class="py-1 pr-2 text-left align-top">IV.</td><td class="py-1 uppercase">WAKTU PELAKSANAAN</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5">${sanitizeHTML(waktuPelaksanaanDisplay)}</td></tr>

                        <tr class="font-bold"><td class="py-1 pr-2 text-left align-top">V.</td><td class="py-1 uppercase">HASIL KEGIATAN/PEKERJAAN</td></tr>
                        <tr>
                            <td class="pb-1.5"></td>
                            <td class="pb-1.5">
                                Hasil kegiatan yang dicapai adalah ${docData.realisasiVal} ${sanitizeHTML(docData.satuan)} (dari ${docData.jumlahLaporan} laporan unit/tim terkait)
                            </td>
                        </tr>

                        <tr class="font-bold"><td class="py-1 pr-2 text-left align-top">VI.</td><td class="py-1 uppercase">PERMASALAHAN YANG DIHADAPI</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5">${sanitizeHTML(docData.permasalahan)}</td></tr>

                        <tr class="font-bold"><td class="py-1 pr-2 text-left align-top">VII.</td><td class="py-1 uppercase">SARAN DAN TINDAK LANJUT</td></tr>
                        <tr><td class="pb-1.5"></td><td class="pb-1.5">${sanitizeHTML(docData.saran)}</td></tr>
                    </tbody>
                </table>

                <div class="pt-4">
                    <div class="text-right text-xs mb-2 pr-4">${sanitizeHTML(docData.tanggalKota)}</div>
                    <div class="grid grid-cols-2 gap-8 text-xs text-center">
                        <div class="flex flex-col items-center">
                            <p class="font-semibold">Yang membuat,</p>
                            <p class="font-bold mb-1">Direktur</p>
                            <div class="h-20 flex items-center justify-center my-1">
                                ${docData.signatureManualDir ? `<img src="${docData.signatureManualDir}" alt="TTD Direktur" class="max-h-20 mx-auto">` : ''}
                            </div>
                            <p class="font-bold underline">${sanitizeHTML(docData.penyusunName)}</p>
                            <p>NIP. ${sanitizeHTML(docData.penyusunNip)}</p>
                        </div>
                        <div class="flex flex-col items-center">
                            <p class="font-semibold">Menyetujui,</p>
                            <p class="font-bold mb-1">${sanitizeHTML(docData.penilaiJabatan)}</p>
                            <div class="h-20 my-1"></div>
                            <p class="font-bold underline">${sanitizeHTML(docData.penilaiName)}</p>
                            <p>NIP. ${sanitizeHTML(docData.penilaiNip)}</p>
                        </div>
                    </div>
                </div>
                <div class="text-right text-[11px] font-bold text-slate-500 pt-2">Halaman 1 dari 1</div>
            </div>
        </div>
    `;

    previewBox.scrollIntoView({ behavior: 'smooth' });
};

window.renderDirectDirekturSKPPreview = async function (e) {
    if (e) e.preventDefault();
    const yr = String(document.getElementById('dirDirectSkpTahun').value || '2025');
    const tw = String(document.getElementById('dirDirectSkpTw').value || 'TW 1');
    const indSel = document.getElementById('dirDirectSkpIndikator');
    if (!indSel || !indSel.value) {
        showToast('Pilih indikator kinerja Direktur terlebih dahulu!', 'error');
        return;
    }

    if (!window._dirManualSigHasStroke) {
        showToast('Silakan goreskan tanda tangan manual Direktur pada kotak tanda tangan terlebih dahulu!', 'error');
        return;
    }

    const canvas = document.getElementById('dirDirectSigCanvas');
    const signatureManualDir = canvas ? canvas.toDataURL('image/png') : '';

    const opt = indSel.options[indSel.selectedIndex];
    const indikatorName = indSel.value;
    const targetVal = Number(opt.getAttribute('data-target')) || 100;
    const satuanStr = opt.getAttribute('data-satuan') || '%';

    const tanggalKota = document.getElementById('dirDirectSkpTanggalKota').value.trim();
    const penilaiName = document.getElementById('dirDirectSkpPenilaiName').value.trim() || '........................................';
    const penilaiNip = document.getElementById('dirDirectSkpPenilaiNip').value.trim() || '-';
    const penilaiJabatan = document.getElementById('dirDirectSkpPenilaiJabatan').value.trim() || 'Pejabat Penilai Kinerja';
    const penyusunName = document.getElementById('dirDirectSkpPenyusunName').value.trim();
    const penyusunNip = document.getElementById('dirDirectSkpPenyusunNip').value.trim() || '-';

    const matchingCaps = (DB.capaian || []).filter(c => {
        const matchYr = String(c.tahun || '2025') === yr;
        const matchInd = String(c.targetDirektur || '').trim().toLowerCase() === indikatorName.trim().toLowerCase();
        const matchTw = tw === 'Semua' ? true : String(c.triwulan || '').trim().toUpperCase() === tw.trim().toUpperCase();
        return matchYr && matchInd && matchTw;
    });

    const totalReal = matchingCaps.reduce((acc, c) => acc + (Number(c.realisasi) || 0), 0);
    const avgReal = matchingCaps.length > 0 ? Number((totalReal / matchingCaps.length).toFixed(2)) : 0;
    const uraianGabungan = matchingCaps.length > 0
        ? Array.from(new Set(matchingCaps.map(c => c.uraianPekerjaan || c.program).filter(Boolean))).join('; ')
        : 'Melaksanakan program dan kebijakan strategis Politeknik Industri Petrokimia Banten sesuai indikator kinerja Direktur.';
    const kendalaGabungan = matchingCaps.length > 0
        ? (Array.from(new Set(matchingCaps.map(c => c.permasalahan).filter(p => p && p !== '-'))).join('; ') || 'Tidak ada kendala signifikan')
        : 'Tidak ada kendala signifikan';
    const saranGabungan = matchingCaps.length > 0
        ? (Array.from(new Set(matchingCaps.map(c => c.rekomendasi).filter(r => r && r !== '-'))).join('; ') || '-')
        : '-';

    if (!Array.isArray(DB.direkturSkpLogs)) DB.direkturSkpLogs = [];
    const logEntry = {
        id: 'dirskp_' + Date.now(),
        tahun: yr,
        triwulan: tw,
        indikator: indikatorName,
        targetVal,
        satuan: satuanStr,
        realisasiVal: avgReal,
        jumlahLaporan: matchingCaps.length,
        uraianKegiatan: uraianGabungan,
        permasalahan: kendalaGabungan,
        saran: saranGabungan,
        tanggalKota,
        penilaiJabatan,
        penilaiName,
        penilaiNip,
        penyusunName,
        penyusunNip,
        signatureManualDir,
        printedAt: new Date().toISOString(),
        printedAtLabel: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    };

    DB.direkturSkpLogs.push(logEntry);
    if (typeof recordAuditLog === 'function') {
        recordAuditLog('Cetak SKP Direktur', 'Laporan SKP Direktur', `Direktur mencetak SKP indikator "${indikatorName}" (${tw} ${yr}).`);
    }
    await saveToMySQL();

    window.renderDirekturSkpMonitoringTable();
    window.renderDirekturSkpDocument(logEntry);
    showToast('Log cetakan SKP Direktur tersimpan & pratinjau siap dicetak!');
};

window.printDirectDirekturSKP = function () {
    const sheet = document.getElementById('dirDirectSkpPrintSheet');
    if (!sheet) return;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
        window.print();
        return;
    }
    win.document.write(`
        <html>
        <head>
            <title>Cetak SKP Direktur</title>
            <script src="https://cdn.tailwindcss.com"><\/script>
            <style>
                @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
                body { font-family: "Times New Roman", Times, serif; padding: 24px; color: #0f172a; }
            </style>
        </head>
        <body>${sheet.innerHTML}</body>
        </html>
    `);
    win.document.close();
    setTimeout(() => { win.focus(); win.print(); }, 500);
};

(function initDirekturExportSkpInjector() {
    const injectPanel = () => {
        if (typeof currentUser === 'undefined' || !currentUser) return;
        const roles = typeof getUserRoles === 'function' ? getUserRoles(currentUser) : [currentUser.role];
        if (!roles.includes('admin') && !roles.includes('direktur')) return;

        const pageTitleEl = document.getElementById('pageTitle');
        const mainContent = document.getElementById('mainContent');
        if (!pageTitleEl || !mainContent) return;

        const titleTxt = (pageTitleEl.innerText || '').toLowerCase();
        if (!titleTxt.includes('ekspor') && !titleTxt.includes('export') && !titleTxt.includes('download pdf')) return;
        if (document.getElementById('direkturDirectSkpPanel')) return;

        const dirInfo = typeof getAdminDirekturData === 'function'
            ? getAdminDirekturData()
            : { name: currentUser.name, nip: currentUser.nip || '-' };

        const panel = document.createElement('div');
        panel.id = 'direkturDirectSkpPanel';
        panel.className = 'bg-white rounded-2xl shadow-sm border-2 border-indigo-200 p-6 space-y-5 mb-6 animate-fadeIn';
        panel.innerHTML = `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-100 pb-4">
                <div>
                    <div class="flex items-center gap-2">
                        <span class="px-2.5 py-0.5 bg-indigo-100 text-indigo-700 rounded-full text-[10px] font-extrabold uppercase">Khusus Direktur & Admin</span>
                        <span class="px-2.5 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-bold">Tanpa Approval</span>
                    </div>
                    <h3 class="font-bold text-slate-900 text-base mt-1 flex items-center gap-2">
                        <i class="fa-solid fa-user-tie text-indigo-600"></i> Cetak SKP Khusus Direktur (Per Indikator)
                    </h3>
                    <p class="text-xs text-slate-500">Pilih indikator kinerja Direktur dan atur pejabat penilai sebelum mencetak PDF tanpa alur pengajuan/approval.</p>
                </div>
            </div>

            <form onsubmit="renderDirectDirekturSKPPreview(event)" class="space-y-4 text-xs">
                <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Tahun SKP</label>
                        <select id="dirDirectSkpTahun" onchange="populateDirDirectSkpIndicators(); renderDirekturSkpMonitoringTable();" class="w-full p-2.5 bg-slate-50 border rounded-xl font-bold">
                            <option value="2025">2025</option>
                            <option value="2026" selected>2026</option>
                            <option value="2027">2027</option>
                            <option value="2028">2028</option>
                            <option value="2029">2029</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Triwulan</label>
                        <select id="dirDirectSkpTw" class="w-full p-2.5 bg-slate-50 border rounded-xl font-bold">
                            <option value="TW 1">Triwulan I (TW 1)</option>
                            <option value="TW 2">Triwulan II (TW 2)</option>
                            <option value="TW 3">Triwulan III (TW 3)</option>
                            <option value="TW 4">Triwulan IV (TW 4)</option>
                            <option value="Semua">Semua Triwulan (Jan - Des)</option>
                        </select>
                    </div>
                    <div class="md:col-span-2">
                        <label class="block font-bold text-slate-700 mb-1">Pilih Indikator Kinerja Direktur yang Dicetak</label>
                        <select id="dirDirectSkpIndikator" required class="w-full p-2.5 bg-slate-50 border border-indigo-300 rounded-xl font-semibold text-slate-800"></select>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Tempat & Tanggal Cetak Laporan</label>
                        <input type="text" id="dirDirectSkpTanggalKota" value="Serang, ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}" required class="w-full p-2 bg-white border rounded-lg font-medium">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Predikat Capaian Kinerja</label>
                        <select id="dirDirectSkpPredikat" class="w-full p-2 bg-white border rounded-lg font-bold text-emerald-700">
                            <option value="Di Bawah Ekspektasi">Di Bawah Ekspektasi</option>
                            <option value="Sesuai Ekspektasi" selected>Sesuai Ekspektasi</option>
                            <option value="Di Atas Ekspektasi">Di Atas Ekspektasi</option>
                        </select>
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Jabatan Pejabat Penilai (Manual)</label>
                        <input type="text" id="dirDirectSkpPenilaiJabatan" value="Kepala BPSDMI" placeholder="Contoh: Kepala BPSDMI" class="w-full p-2 bg-white border rounded-lg font-semibold">
                    </div>

                    <div>
                        <label class="block font-bold text-slate-700 mb-1">Nama Pejabat Penilai (Input Manual)</label>
                        <input type="text" id="dirDirectSkpPenilaiName" value="" placeholder="Kosong / ketik nama pejabat penilai..." class="w-full p-2 bg-white border border-amber-300 rounded-lg font-semibold">
                    </div>
                    <div>
                        <label class="block font-bold text-slate-700 mb-1">NIP Pejabat Penilai (Input Manual)</label>
                        <input type="text" id="dirDirectSkpPenilaiNip" value="" placeholder="Kosong / ketik NIP pejabat penilai..." class="w-full p-2 bg-white border border-amber-300 rounded-lg font-mono">
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <div>
                            <label class="block font-bold text-slate-700 mb-1">Penyusun (Direktur)</label>
                            <input type="text" id="dirDirectSkpPenyusunName" value="${sanitizeHTML(dirInfo.name)}" readonly class="w-full p-2 bg-slate-100 border rounded-lg font-semibold text-slate-700 cursor-not-allowed">
                        </div>
                        <div>
                            <label class="block font-bold text-slate-700 mb-1">NIP Direktur</label>
                            <input type="text" id="dirDirectSkpPenyusunNip" value="${sanitizeHTML(dirInfo.nip || '-')}" readonly class="w-full p-2 bg-slate-100 border rounded-lg font-mono text-slate-700 cursor-not-allowed">
                        </div>
                    </div>
                </div>

                <div class="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
                    <div class="flex items-center justify-between">
                        <label class="block font-bold text-slate-700"><i class="fa-solid fa-pen-nib mr-1 text-indigo-600"></i>Tanda Tangan Manual Direktur</label>
                        <button type="button" onclick="clearDirManualSigPad()" class="px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg font-bold text-[10px]">
                            <i class="fa-solid fa-eraser mr-1"></i>Bersihkan TTD
                        </button>
                    </div>
                    <canvas id="dirDirectSigCanvas" width="600" height="140" class="w-full max-w-md h-28 bg-white border-2 border-dashed border-slate-300 rounded-xl touch-none cursor-crosshair"></canvas>
                </div>

                <div class="flex justify-end">
                    <button type="submit" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow flex items-center space-x-2">
                        <i class="fa-solid fa-eye"></i><span>Tampilkan Pratinjau & Cetak SKP Direktur</span>
                    </button>
                </div>
            </form>

            <div id="dirDirectSkpMonitoringContainer" class="grid grid-cols-1 lg:grid-cols-2 gap-4 border-t pt-4"></div>
            <div id="dirDirectSkpPreviewArea" class="hidden border-t pt-5"></div>
        `;

        mainContent.prepend(panel);
        window.populateDirDirectSkpIndicators();
        window.initDirManualSigPad();
        window.renderDirekturSkpMonitoringTable();
    };

    const obs = new MutationObserver(() => injectPanel());
    obs.observe(document.body, { childList: true, subtree: true });
    setInterval(injectPanel, 800);
})();
