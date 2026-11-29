// =========================================================================
// KI-JARO CORE STATE, AUTH, SESSION, EMAIL & MYSQL SYNC (TAHAP 1)
// =========================================================================

window.DB = window.DB || {
    users: [],
    timKerjaList: ['Akademik', 'Kemahasiswaan & Kerjasama', 'Umum & Keuangan', 'Penjaminan Mutu & Inovasi'],
    unitList: [
        'Prodi TMIP', 'Prodi TIIP', 'Prodi TPIP', 'UPPM', 'LSP', 'CDC',
        'Inkubator Bisnis', 'Transformasi Industri Digital 4.0', 'SPM', 'PMB',
        'Subbag Umum dan Keuangan', 'Subbag Akademik Kemahasiswaan dan Kerjasama'
    ],
    renstraTujuanKemenperin: [],
    renstraBPSDMI: [],
    renstraSasaranKinerja: [],
    renstraIndikatorKinerja: [],
    cascadingDirektur: [],
    cascadingTim: [],
    cascadingUnit: [],
    capaian: [],
    risiko: [],
    monevDocs: [],
    masukanItjen: [],
    approvalLaporan: [],
    approvalSKP: [],
    direkturSkpLogs: [],
    realisasiAnggaranAdmin: [],
    auditLogs: [],
    notifications: []
};

window.ROLE_LABELS = window.ROLE_LABELS || {
    admin: 'Administrator Sistem',
    direktur: 'Direktur',
    pudir2: 'Wakil Direktur II (Pudir 2)',
    tim_kerja: 'Ketua Tim Kerja',
    ketua_unit: 'Ketua Unit / Prodi / Subbag',
    koordinator: 'Koordinator',
    tendik: 'Tenaga Kependidikan (Tendik)',
    program: 'Tim Program / Pelaksana',
    viewer: 'Viewer / Pengamat'
};

window.SUB_UNIT_ROLES = window.SUB_UNIT_ROLES || ['koordinator', 'tendik', 'program'];
window.IDLE_TIMEOUT_MS = window.IDLE_TIMEOUT_MS || (60 * 60 * 1000); // 1 jam
let _idleTimerId = null;

window.currentUser = window.currentUser || null;

// Sanitasi karakter HTML agar aman saat disisipkan ke template DOM
window.sanitizeHTML = function (str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};

// Ambil seluruh role aktif milik pengguna (mendukung multi-role)
window.getUserRoles = function (userObj) {
    if (!userObj) return [];
    if (Array.isArray(userObj.roles) && userObj.roles.length > 0) {
        return Array.from(new Set(userObj.roles.map(r => String(r).trim()).filter(Boolean)));
    }
    return userObj.role ? [String(userObj.role).trim()] : [];
};

// Periksa apakah akun hanya berperan sebagai viewer
window.isPureViewer = function (userObj = window.currentUser) {
    if (!userObj) return true;
    const roles = getUserRoles(userObj);
    return roles.length > 0 && roles.every(r => r === 'viewer');
};

// Validasi hak akses aksi tulis/ubah data
window.requireWriteAccess = function (allowedRoles = []) {
    if (!window.currentUser) {
        if (typeof showToast === 'function') showToast('Sesi login tidak ditemukan. Silakan login kembali.', 'error');
        return false;
    }
    const roles = getUserRoles(window.currentUser);
    if (roles.includes('admin')) return true;
    if (isPureViewer(window.currentUser)) {
        if (typeof showToast === 'function') showToast('Mode Viewer hanya memiliki hak baca.', 'error');
        return false;
    }
    if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) return true;
    const hasAccess = roles.some(r => allowedRoles.includes(r));
    if (!hasAccess && typeof showToast === 'function') {
        showToast('Anda tidak memiliki hak akses untuk melakukan tindakan ini.', 'error');
    }
    return hasAccess;
};

// Perbarui stempel waktu aktivitas dan reset timer idle 1 jam
window.updateLastActivity = function () {
    const now = Date.now();
    try {
        localStorage.setItem('ki_jaro_last_active', String(now));
    } catch (e) { }

    if (_idleTimerId) clearTimeout(_idleTimerId);
    if (window.currentUser) {
        _idleTimerId = setTimeout(() => {
            try {
                localStorage.removeItem('ki_jaro_user');
                localStorage.removeItem('ki_jaro_last_active');
            } catch (e) { }
            window.currentUser = null;
            if (typeof renderLogin === 'function') renderLogin();
            if (typeof showToast === 'function') showToast('Sesi berakhir otomatis karena tidak ada aktivitas selama 1 jam.', 'info');
        }, window.IDLE_TIMEOUT_MS);
    }
};

// =========================================================================
// HELPER NOTIFIKASI EMAIL OTOMATIS VIA BACKEND (/api/send-email)
// =========================================================================
window.KIJARO_EMAIL_DEV_MODE = true;
window.KIJARO_EMAIL_DEV_TARGET = 'deni.saputra@poltek-petrokimia.ac.id';

window.getAdminSenderEmail = function () {
    const adminUser = (window.DB.users || []).find(u => getUserRoles(u).includes('admin'));
    return adminUser && adminUser.username ? adminUser.username : 'deni.saputra@poltek-petrokimia.ac.id';
};

window.getEmailsByCriteria = function ({ role, unit, timKey, username } = {}) {
    const users = Array.isArray(window.DB.users) ? window.DB.users : [];
    return users.filter(u => {
        if (!u.username || !String(u.username).includes('@')) return false;
        if (username && String(u.username).toLowerCase() === String(username).toLowerCase()) return true;
        if (username) return false;
        const uRoles = getUserRoles(u);
        if (role && !uRoles.includes(role)) return false;
        if (unit && String(u.unit || '').trim().toLowerCase() !== String(unit).trim().toLowerCase()) return false;
        if (timKey && String(u.timKey || '').trim().toLowerCase() !== String(timKey).trim().toLowerCase()) return false;
        return true;
    }).map(u => u.username);
};

window.sendKijaroEmail = async function (toEmails, subject, bodyHtml) {
    try {
        const list = (Array.isArray(toEmails) ? toEmails : [toEmails])
            .map(e => String(e || '').trim().toLowerCase())
            .filter(e => e.includes('@'));
        const intendedRecipients = Array.from(new Set(list));
        if (intendedRecipients.length === 0) return;

        const finalRecipients = window.KIJARO_EMAIL_DEV_MODE
            ? [window.KIJARO_EMAIL_DEV_TARGET]
            : intendedRecipients;

        const devBanner = window.KIJARO_EMAIL_DEV_MODE ? `
            <div style="background: #fef3c7; border: 1px solid #f59e0b; color: #92400e; padding: 10px 14px; border-radius: 8px; font-size: 12px; margin-bottom: 16px;">
                <strong>[MODE UJI COBA / SANDBOX]</strong><br>
                Penerima Asli Seharusnya: <code>${intendedRecipients.join(', ')}</code>
            </div>
        ` : '';

        const wrappedHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                <div style="background: #1e3a8a; color: #ffffff; padding: 16px 24px;">
                    <h2 style="margin: 0; font-size: 16px;">Ki-Jaro — Kinerja Jawara Petro</h2>
                    <p style="margin: 4px 0 0; font-size: 12px; color: #bfdbfe;">Politeknik Industri Petrokimia Banten</p>
                </div>
                <div style="padding: 20px 24px; color: #1e293b; font-size: 14px; line-height: 1.6;">
                    ${devBanner}
                    ${bodyHtml}
                    <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0;">
                        <a href="https://ki-jaro.poltek-petrokimia.ac.id" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: bold; font-size: 13px;">Buka Sistem Ki-Jaro</a>
                    </div>
                </div>
                <div style="background: #f8fafc; padding: 12px 24px; font-size: 11px; color: #64748b; text-align: center;">
                    Email otomatis dari sistem Ki-Jaro (notifikasi@poltek-petrokimia.ac.id). Mohon tidak membalas email ini.
                </div>
            </div>
        `;

        await fetch('/api/send-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                to: finalRecipients,
                subject: `${window.KIJARO_EMAIL_DEV_MODE ? '[TEST] ' : ''}[Ki-Jaro] ${subject}`,
                html: wrappedHtml
            })
        });
    } catch (err) {
        console.warn('Notifikasi email gagal terkirim (non-blocking):', err);
    }
};

// =========================================================================
// SINKRONISASI DATA KE MYSQL
// =========================================================================
window.loadDataFromMySQL = async function () {
    try {
        const response = await fetch('/api/load-state/main_kijaro');
        const result = await response.json();
        if (result && result.success && result.data) {
            Object.assign(window.DB, result.data);

            if (Array.isArray(window.DB.users)) {
                window.DB.users.forEach(u => {
                    if (u.role === 'admin' && (u.username === 'admin' || u.username === 'admin@poltek-petrokimia.ac.id')) {
                        u.username = 'deni.saputra@poltek-petrokimia.ac.id';
                    } else if (u.username && !String(u.username).includes('@')) {
                        u.username = `${String(u.username).trim().toLowerCase()}@poltek-petrokimia.ac.id`;
                    }
                });
            }
            console.log('Data berhasil dimuat dari MySQL.');
        }
    } catch (e) {
        console.error('Gagal memuat dari MySQL:', e);
    }
};

window.saveToMySQL = async function () {
    try {
        const res = await fetch('/api/save-state', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                key: 'main_kijaro',
                value: window.DB
            })
        });
        const json = await res.json();
        console.log('Data tersimpan ke MySQL:', json);
        return json;
    } catch (e) {
        console.error('Gagal menyimpan ke MySQL:', e);
        return null;
    }
};

// Refresh tampilan aktif setelah data termuat
window.refreshActiveKijaroView = function () {
    const mainEl = document.getElementById('mainContent');
    if (!mainEl || !window.currentUser) return;

    if (typeof window.renderDashboardView === 'function') {
        window.renderDashboardView(mainEl);
        return;
    }
    if (typeof window.renderDashboard === 'function') {
        window.renderDashboard(mainEl);
        return;
    }
    if (typeof window.renderDashboardLayout === 'function' && document.getElementById('appRoot')) {
        window.renderDashboardLayout();
    }
};

// =========================================================================
// INISIALISASI APLIKASI & PEMULIHAN SESI
// =========================================================================
window.onload = async function () {
    try {
        await window.loadDataFromMySQL();
    } catch (err) {
        console.warn('Gagal load dari MySQL, lanjutkan dengan data default/lokal.', err);
    }

    (window.DB.cascadingTim || []).forEach(ct => {
        if (ct.isSupport && !ct.validationStatus) {
            ct.validationStatus = 'Disetujui';
            ct.tier = '5.5';
        }
    });
    (window.DB.cascadingUnit || []).forEach(cu => {
        if (cu.isSupport && !cu.validationStatus) {
            cu.validationStatus = 'Disetujui';
            cu.tier = '6.5';
        }
    });

    const savedUser = localStorage.getItem('ki_jaro_user');
    const lastActive = parseInt(localStorage.getItem('ki_jaro_last_active') || '0', 10);

    if (savedUser) {
        if (lastActive > 0 && (Date.now() - lastActive >= window.IDLE_TIMEOUT_MS)) {
            localStorage.removeItem('ki_jaro_user');
            localStorage.removeItem('ki_jaro_last_active');
            if (typeof renderLogin === 'function') renderLogin();
            if (typeof showToast === 'function') showToast('Sesi Anda telah berakhir (>1 jam tanpa aktivitas). Silakan login kembali.', 'info');
            return;
        }
        try {
            const parsed = JSON.parse(savedUser);
            const freshUser = (window.DB.users || []).find(u => u.username === parsed.username);
            if (freshUser) {
                const roles = getUserRoles(freshUser);
                freshUser.roles = roles;
                freshUser.role = (parsed.role && roles.includes(parsed.role)) ? parsed.role : roles[0];
                window.currentUser = freshUser;
            } else {
                window.currentUser = parsed;
            }
            window.updateLastActivity();
            if (typeof renderDashboardLayout === 'function') renderDashboardLayout();
            if (typeof window.refreshActiveKijaroView === 'function') {
                setTimeout(() => window.refreshActiveKijaroView(), 150);
            }
        } catch (e) {
            if (typeof renderLogin === 'function') renderLogin();
        }
    } else {
        if (typeof renderLogin === 'function') renderLogin();
    }
};
