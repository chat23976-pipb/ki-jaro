// =========================================================================
// KI-JARO CASCADING SUPPORT INDICATORS (TIER 5.5 & 6.5)
// =========================================================================

window.openIndikatorSupportModal = function (level) {
    const modal = document.getElementById('indikatorSupportModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.getElementById('isLevel').value = level;
    document.getElementById('isNama').value = '';
    document.getElementById('isTarget').value = '100';
    document.getElementById('isSatuan').value = '%';

    const parentSelect = document.getElementById('isParentInduk');
    parentSelect.innerHTML = '<option value="">-- Memuat Induk... --</option>';

    let options = [];
    if (level === 'Level1') {
        const dirCasc = (DB.cascadingDirektur || []).filter(c => Array.isArray(c.timKeys) && c.timKeys.includes(currentUser.timKey) && String(c.tahun || '2025') === '2025');
        options = dirCasc.map(c => ({
            id: c.id,
            text: `${c.target} (Target: ${c.targetVal} ${c.satuan})`,
            isUtama: typeof isTimUtamaInDir === 'function' ? isTimUtamaInDir(c, currentUser.timKey) : false,
            target: c.targetVal,
            satuan: c.satuan,
            parentName: c.target
        }));
    } else if (level === 'Level2' || level === 'Level3') {
        const timCasc = (DB.cascadingTim || []).filter(c => Array.isArray(c.unitTargets) && c.unitTargets.includes(currentUser.unit) && String(c.tahun || '2025') === '2025');
        options = timCasc.map(c => {
            const dirObj = (DB.cascadingDirektur || []).find(d => d.target === c.targetDirektur && String(d.tahun || '2025') === '2025');
            return {
                id: c.id,
                text: `${c.targetDirektur} (Target: ${dirObj ? dirObj.targetVal : 100} ${dirObj ? dirObj.satuan : '%'})`,
                isUtama: typeof isUnitUtamaInTim === 'function' ? isUnitUtamaInTim(c, currentUser.unit) : false,
                target: dirObj ? dirObj.targetVal : 100,
                satuan: dirObj ? dirObj.satuan : '%',
                parentName: c.targetDirektur
            };
        });
    }

    if (options.length === 0) {
        parentSelect.innerHTML = '<option value="">Belum ada indikator induk yang tersedia.</option>';
    } else {
        parentSelect.innerHTML = options.map(o => `<option value="${o.id}" data-isutama="${o.isUtama}" data-target="${o.target}" data-satuan="${o.satuan}" data-parentname="${o.parentName}">${o.text}</option>`).join('');
    }

    const recipientCont = document.getElementById('isStafContainer');
    const recipientList = document.getElementById('isStafList');
    const recipientLabel = recipientCont.querySelector('label');

    if (level === 'Level1') {
        recipientCont.classList.remove('hidden');
        recipientLabel.innerText = 'Pilih Unit / Prodi Penerima (Opsional — kosongkan jika individu)';
        const unitList = (DB.users || []).filter(u => u.role === 'ketua_unit' && u.timKey === currentUser.timKey).map(u => u.unit);
        const uniqueUnits = Array.from(new Set(unitList));
        recipientList.innerHTML = uniqueUnits.length === 0 ? '<p class="text-slate-400 italic">Tidak ada Unit/Prodi di bawah Tim Kerja ini.</p>' : uniqueUnits.map(u => `
            <label class="flex items-center space-x-2 p-1.5 bg-white rounded border">
                <input type="checkbox" name="isRecipientCheck" value="${u}" class="rounded text-indigo-600">
                <span class="font-semibold text-slate-700">${u}</span>
            </label>
        `).join('');
    } else {
        recipientCont.classList.remove('hidden');
        recipientLabel.innerText = 'Pilih Staf Penerima (Opsional — kosongkan jika individu/bisa lebih dari 1)';
        const unitUsers = (DB.users || []).filter(u => u.unit === currentUser.unit && u.role !== 'ketua_unit' && !u.roles?.includes('ketua_unit'));
        recipientList.innerHTML = unitUsers.length === 0 ? '<p class="text-slate-400 italic">Tidak ada staf di unit ini.</p>' : unitUsers.map(u => `
            <label class="flex items-center space-x-2 p-1.5 bg-white rounded border">
                <input type="checkbox" name="isRecipientCheck" value="${u.username}" class="rounded text-indigo-600">
                <span class="font-semibold text-slate-700">${sanitizeHTML(u.name)} (${ROLE_LABELS[u.role] || u.role})</span>
            </label>
        `).join('');
    }

    window.handleIndukChange();
};

window.closeIndikatorSupportModal = function () {
    const modal = document.getElementById('indikatorSupportModal');
    if (modal) { modal.classList.remove('flex'); modal.classList.add('hidden'); }
};

window.handleIndukChange = function () {
    const sel = document.getElementById('isParentInduk');
    if (!sel || sel.selectedIndex === -1) return;
    const opt = sel.options[sel.selectedIndex];
    const target = opt.getAttribute('data-target');
    const satuan = opt.getAttribute('data-satuan');
    const parentName = opt.getAttribute('data-parentname');

    const namaEl = document.getElementById('isNama');
    const targetEl = document.getElementById('isTarget');
    const satuanEl = document.getElementById('isSatuan');

    if (!namaEl.value || namaEl.value.trim() === '') namaEl.value = parentName;
    targetEl.value = target;
    satuanEl.value = satuan;

    targetEl.readOnly = false;
    satuanEl.readOnly = false;
    targetEl.className = 'w-full p-2.5 bg-white border border-indigo-400 rounded-xl font-bold text-indigo-700 focus:ring-2 focus:ring-indigo-500';
    satuanEl.className = 'w-full p-2.5 bg-white border border-indigo-400 rounded-xl font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500';
};

window.saveIndikatorSupport = async function (e) {
    e.preventDefault();
    const level = document.getElementById('isLevel').value;
    const parentId = document.getElementById('isParentInduk').value;
    if (!parentId) { showToast('Pilih Induk Indikator terlebih dahulu!', 'error'); return; }

    const checkedRecipients = Array.from(document.querySelectorAll('input[name="isRecipientCheck"]:checked')).map(c => c.value);

    const nama = document.getElementById('isNama').value.trim();
    const target = parseFloat(document.getElementById('isTarget').value);
    const satuan = document.getElementById('isSatuan').value.trim();
    const rkTidak = document.getElementById('isRangeTidak').value.trim();
    const rkMencapai = document.getElementById('isRangeMencapai').value.trim();
    const rkMelebihi = document.getElementById('isRangeMelebihi').value.trim();

    if (!nama) { showToast('Nama Indikator harus diisi!', 'error'); return; }
    if (isNaN(target)) { showToast('Target harus berupa angka!', 'error'); return; }

    if (level === 'Level1') {
        DB.cascadingTim.push({
            id: 'ct_sup_' + Date.now(),
            parentDirId: parentId,
            isSupport: true,
            tier: '5.5',
            tahun: (typeof filterCascadingTahun !== 'undefined' && filterCascadingTahun !== 'Semua') ? filterCascadingTahun : '2025',
            targetDirektur: nama,
            timKey: currentUser.timKey,
            unitTargets: checkedRecipients,
            unitRoles: checkedRecipients.reduce((acc, u) => ({ ...acc, [u]: 'Support' }), {}),
            targetVal: target,
            satuan: satuan,
            rangeKinerja: { tidakMencapai: rkTidak, mencapai: rkMencapai, melebihi: rkMelebihi },
            createdBy: currentUser.name,
            createdAt: new Date().toISOString()
        });
        showToast(checkedRecipients.length === 0
            ? 'Indikator Tambahan Tim (individu) berhasil disimpan!'
            : 'Indikator Tambahan Tim berhasil disimpan!');
    } else {
        DB.cascadingUnit.push({
            id: 'cu_sup_' + Date.now(),
            parentTimId: parentId,
            isSupport: true,
            tier: '6.5',
            tahun: (typeof filterCascadingTahun !== 'undefined' && filterCascadingTahun !== 'Semua') ? filterCascadingTahun : '2025',
            targetDirektur: nama,
            unit: currentUser.unit,
            subTargets: checkedRecipients,
            subRoles: checkedRecipients.reduce((acc, u) => ({ ...acc, [u]: 'Support' }), {}),
            targetVal: target,
            satuan: satuan,
            rangeKinerja: { tidakMencapai: rkTidak, mencapai: rkMencapai, melebihi: rkMelebihi },
            createdBy: currentUser.name,
            createdAt: new Date().toISOString()
        });
        showToast(checkedRecipients.length === 0
            ? 'Indikator Tambahan Unit (individu) berhasil disimpan!'
            : 'Indikator Tambahan Unit berhasil disimpan!');
    }

    await saveToMySQL();
    window.closeIndikatorSupportModal();
    if (typeof renderCascadingView === 'function') renderCascadingView(document.getElementById('mainContent'));
};

window.openValidateSupportModal = function () {
    showToast('Indikator Tambahan kini tidak memerlukan validasi. Cukup ada parent/induk yang jelas.', 'info');
};

window.submitValidateSupport = async function () {
    return;
};

window.openEditSupportIndicator = function (id, tier) {
    let item = null;
    if (tier === '5.5') item = (DB.cascadingTim || []).find(x => String(x.id) === String(id));
    else if (tier === '6.5') item = (DB.cascadingUnit || []).find(x => String(x.id) === String(id));
    if (!item) { showToast('Indikator tidak ditemukan!', 'error'); return; }

    let existing = document.getElementById('editSupportModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'editSupportModal';
    modal.className = 'fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 overflow-y-auto';
    modal.innerHTML = `
        <div class="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4 my-8">
            <div class="flex justify-between items-center border-b pb-3">
                <h3 class="font-bold text-slate-900 text-base">
                    <i class="fa-solid fa-pen text-amber-600 mr-2"></i>Edit Indikator Tambahan (Tier ${tier})
                </h3>
                <button type="button" onclick="document.getElementById('editSupportModal').remove()" class="text-slate-400 hover:text-slate-600">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
            <form onsubmit="saveEditSupportIndicator(event, '${id}', '${tier}')" class="space-y-3 text-xs">
                <div>
                    <label class="block font-bold mb-1">Nama Indikator Tambahan</label>
                    <input type="text" id="esNama" required value="${sanitizeHTML(item.targetDirektur)}" class="w-full p-2.5 bg-slate-50 border rounded-xl">
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <label class="block font-bold mb-1">Target</label>
                        <input type="number" step="any" id="esTarget" required value="${item.targetVal !== undefined ? item.targetVal : 100}" class="w-full p-2.5 bg-white border border-indigo-400 rounded-xl font-bold text-indigo-700">
                    </div>
                    <div>
                        <label class="block font-bold mb-1">Satuan</label>
                        <input type="text" id="esSatuan" required value="${sanitizeHTML(item.satuan || '%')}" class="w-full p-2.5 bg-white border border-indigo-400 rounded-xl font-semibold">
                    </div>
                </div>
                <div class="bg-blue-50 p-3 rounded-xl border border-blue-200 text-[10px] text-blue-800">
                    <i class="fa-solid fa-info-circle mr-1"></i> Indikator Tambahan boleh diedit target & satuannya tanpa perlu validasi.
                </div>
                <div class="flex justify-end space-x-2 pt-2 border-t">
                    <button type="button" onclick="document.getElementById('editSupportModal').remove()" class="px-4 py-2 bg-slate-200 rounded-xl font-semibold">Batal</button>
                    <button type="submit" class="px-5 py-2 bg-indigo-600 text-white rounded-xl font-bold shadow">Simpan Perubahan</button>
                </div>
            </form>
        </div>
    `;
    document.body.appendChild(modal);
};

window.saveEditSupportIndicator = async function (e, id, tier) {
    e.preventDefault();
    let item = null;
    if (tier === '5.5') item = (DB.cascadingTim || []).find(x => String(x.id) === String(id));
    else if (tier === '6.5') item = (DB.cascadingUnit || []).find(x => String(x.id) === String(id));
    if (!item) { showToast('Indikator tidak ditemukan!', 'error'); return; }

    item.targetDirektur = sanitizeHTML(document.getElementById('esNama').value.trim());
    item.targetVal = parseFloat(document.getElementById('esTarget').value) || 100;
    item.satuan = document.getElementById('esSatuan').value.trim() || '%';

    await saveToMySQL();
    const m = document.getElementById('editSupportModal');
    if (m) m.remove();
    showToast('Indikator tambahan berhasil diperbarui!');
    if (typeof renderCascadingView === 'function') renderCascadingView(document.getElementById('mainContent'));
};

window.deleteIndikatorSupport = async function (id) {
    if (currentUser.role !== 'admin' && isPureViewer()) return;
    const inTim = (DB.cascadingTim || []).find(x => String(x.id) === String(id) && x.isSupport);
    const inUnit = (DB.cascadingUnit || []).find(x => String(x.id) === String(id) && x.isSupport);
    const item = inTim || inUnit;
    if (!item) { showToast('Indikator tambahan tidak ditemukan!', 'error'); return; }
    if (!confirm(`Hapus indikator tambahan "${item.targetDirektur}"?`)) return;

    if (inTim) DB.cascadingTim = DB.cascadingTim.filter(x => String(x.id) !== String(id));
    if (inUnit) DB.cascadingUnit = DB.cascadingUnit.filter(x => String(x.id) !== String(id));

    if (typeof recordAuditLog === 'function') {
        recordAuditLog('Hapus Indikator Tambahan', 'Cascading', `Menghapus indikator "${item.targetDirektur}" (Tier ${item.tier || '?'})`);
    }
    await saveToMySQL();
    showToast('Indikator tambahan berhasil dihapus.', 'info');
    if (typeof renderCascadingView === 'function') renderCascadingView(document.getElementById('mainContent'));
};