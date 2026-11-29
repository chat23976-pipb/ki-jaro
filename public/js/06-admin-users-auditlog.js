// =========================================================================
// KI-JARO USER MANAGEMENT, VALIDATOR PREVIEW & AUDIT LOG HELPERS
// =========================================================================

window.updateValidatorPreview = function () {
    const previewEl = document.getElementById('uValidatorPreview');
    if (!previewEl) return;

    const checkedRoles = Array.from(document.querySelectorAll('input[name="uRoleCheck"]:checked')).map(c => c.value);
    const unitVal = (document.getElementById('uUnit') ? document.getElementById('uUnit').value : '').trim();
    const timKeyEl = document.getElementById('uTimKey');
    const subUnitRoles = typeof SUB_UNIT_ROLES !== 'undefined' ? SUB_UNIT_ROLES : ['koordinator', 'tendik', 'program'];

    if (checkedRoles.length === 0) {
        previewEl.innerHTML = '<span class="italic text-slate-400">Akan tampil setelah role & unit dipilih</span>';
        return;
    }

    const hasSubUnitRole = checkedRoles.some(r => subUnitRoles.includes(r));
    const hasKetuaUnit = checkedRoles.includes('ketua_unit');
    if ((hasSubUnitRole || hasKetuaUnit) && unitVal && timKeyEl) {
        const ketuaUnitOfSameUnit = (DB.users || []).find(u =>
            u.role === 'ketua_unit' &&
            String(u.unit || '').trim().toLowerCase() === unitVal.toLowerCase()
        );
        if (ketuaUnitOfSameUnit && ketuaUnitOfSameUnit.timKey) {
            timKeyEl.value = ketuaUnitOfSameUnit.timKey;
        }
    }

    const primaryRole = checkedRoles[0];
    const fakeUser = {
        role: primaryRole,
        unit: unitVal,
        timKey: timKeyEl ? timKeyEl.value : ''
    };
    const validator = typeof getValidatorForUser === 'function' ? getValidatorForUser(fakeUser) : null;

    if (validator && validator.name !== '-') {
        const isWarning = validator.name.includes('(Harap isi');
        const colorClass = isWarning ? 'bg-rose-600' : 'bg-indigo-600';
        previewEl.innerHTML = `
            <div class="flex items-center space-x-2">
                <span class="w-7 h-7 rounded-full ${colorClass} text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                    ${isWarning ? '!' : sanitizeHTML(validator.name.charAt(0).toUpperCase())}
                </span>
                <div class="min-w-0">
                    <p class="font-bold ${isWarning ? 'text-rose-700' : 'text-slate-900'} truncate">${sanitizeHTML(validator.name)}</p>
                    <p class="text-[10px] text-slate-500 truncate">${sanitizeHTML(validator.roleLabel || '')}</p>
                </div>
            </div>
        `;
    } else {
        previewEl.innerHTML = '<span class="italic text-slate-400">Tidak memerlukan validator berjenjang</span>';
    }
};

window.recordAuditLog = function (action, moduleName, detail) {
    if (!Array.isArray(DB.auditLogs)) DB.auditLogs = [];
    const actor = window.currentUser || {};
    DB.auditLogs.unshift({
        id: 'aud_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        timestamp: new Date().toISOString(),
        timestampLabel: new Date().toLocaleString('id-ID'),
        actorName: actor.name || 'Sistem',
        actorUsername: actor.username || '-',
        actorRole: actor.role || '-',
        actorUnit: actor.unit || '-',
        action: action || '-',
        module: moduleName || '-',
        detail: detail || '-'
    });
};