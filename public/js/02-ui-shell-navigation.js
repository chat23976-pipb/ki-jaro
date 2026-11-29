// =========================================================================
// KI-JARO UI UTILITIES, SIGNATURE CANVAS, THEME DRAWER & ACCESSIBILITY
// =========================================================================

window.showToast = window.showToast || function (message, type = 'success') {
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.className = 'fixed top-4 right-4 z-[120] space-y-2 pointer-events-auto';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const styleMap = {
        success: 'bg-emerald-600 text-white border-emerald-700',
        error: 'bg-rose-600 text-white border-rose-700',
        info: 'bg-blue-700 text-white border-blue-800',
        warning: 'bg-amber-500 text-slate-950 border-amber-600'
    };
    const iconMap = {
        success: 'fa-circle-check',
        error: 'fa-circle-xmark',
        info: 'fa-circle-info',
        warning: 'fa-triangle-exclamation'
    };

    toast.className = `px-4 py-3 rounded-xl shadow-lg border text-xs font-bold flex items-center space-x-2.5 animate-fadeIn max-w-sm ${styleMap[type] || styleMap.success}`;
    toast.innerHTML = `<i class="fa-solid ${iconMap[type] || iconMap.success} text-sm shrink-0"></i><span>${typeof sanitizeHTML === 'function' ? sanitizeHTML(message) : message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.25s ease';
        setTimeout(() => toast.remove(), 260);
    }, 3200);
};

// =========================================================================
// SIGNATURE CANVAS SYSTEM
// =========================================================================
window._sigCanvasCtx = window._sigCanvasCtx || null;
window._sigCallback = window._sigCallback || null;
window._sigDrawing = window._sigDrawing || false;

window._ensureSignatureModal = function () {
    let modal = document.getElementById('signatureCanvasModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'signatureCanvasModal';
    modal.className = 'fixed inset-0 bg-slate-900/70 backdrop-blur-sm hidden items-center justify-center z-[200] p-4';
    modal.innerHTML = `
        <div class="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 space-y-4">
            <div class="flex justify-between items-center border-b pb-3">
                <h3 class="font-bold text-slate-900 text-base">
                    <i class="fa-solid fa-signature text-blue-600 mr-2"></i>
                    Tanda Tangan Manual — <span id="sigModalRoleLabel" class="text-blue-700"></span>
                </h3>
                <button type="button" onclick="closeSignatureCanvasModal(false)" class="text-slate-400 hover:text-slate-600">
                    <i class="fa-solid fa-xmark text-lg"></i>
                </button>
            </div>
            <p class="text-xs text-slate-500">Gambar tanda tangan Anda pada kotak di bawah menggunakan mouse / touch screen.</p>
            <div class="border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 p-2">
                <canvas id="sigCanvas" width="700" height="220" class="w-full touch-none cursor-crosshair bg-white rounded-lg"></canvas>
            </div>
            <div class="flex justify-between items-center pt-2">
                <button type="button" onclick="clearSignatureCanvas()" class="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl font-medium text-xs">
                    <i class="fa-solid fa-eraser mr-1"></i> Hapus
                </button>
                <div class="flex space-x-2">
                    <button type="button" onclick="closeSignatureCanvasModal(false)" class="px-4 py-2 bg-slate-200 text-slate-700 rounded-xl font-medium text-xs">Batal</button>
                    <button type="button" onclick="closeSignatureCanvasModal(true)" class="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-xs">
                        <i class="fa-solid fa-check mr-1"></i> Simpan Tanda Tangan
                    </button>
                </div>
            </div>
        </div>`;
    document.body.appendChild(modal);

    const canvas = modal.querySelector('#sigCanvas');
    _sigCanvasCtx = canvas.getContext('2d');
    _sigCanvasCtx.lineWidth = 2.5;
    _sigCanvasCtx.lineCap = 'round';
    _sigCanvasCtx.lineJoin = 'round';
    _sigCanvasCtx.strokeStyle = '#1e293b';

    const getPos = (e) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const cx = e.touches ? e.touches[0].clientX : e.clientX;
        const cy = e.touches ? e.touches[0].clientY : e.clientY;
        return { x: (cx - rect.left) * scaleX, y: (cy - rect.top) * scaleY };
    };
    const startDraw = (e) => { e.preventDefault(); _sigDrawing = true; const p = getPos(e); _sigCanvasCtx.beginPath(); _sigCanvasCtx.moveTo(p.x, p.y); };
    const draw = (e) => { if (!_sigDrawing) return; e.preventDefault(); const p = getPos(e); _sigCanvasCtx.lineTo(p.x, p.y); _sigCanvasCtx.stroke(); };
    const stopDraw = () => { _sigDrawing = false; };

    canvas.addEventListener('mousedown', startDraw);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDraw);
    canvas.addEventListener('mouseleave', stopDraw);
    canvas.addEventListener('touchstart', startDraw, { passive: false });
    canvas.addEventListener('touchmove', draw, { passive: false });
    canvas.addEventListener('touchend', stopDraw);
    return modal;
};

window.openSignatureCanvasModal = function (roleLabel, callback) {
    _sigCallback = callback;
    const modal = window._ensureSignatureModal();
    const canvas = modal.querySelector('#sigCanvas');
    _sigCanvasCtx.clearRect(0, 0, canvas.width, canvas.height);
    _sigDrawing = false;
    document.getElementById('sigModalRoleLabel').innerText = roleLabel;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
};

window.clearSignatureCanvas = function () {
    const canvas = document.getElementById('sigCanvas');
    if (canvas && _sigCanvasCtx) _sigCanvasCtx.clearRect(0, 0, canvas.width, canvas.height);
};

window.closeSignatureCanvasModal = function (confirm) {
    const modal = document.getElementById('signatureCanvasModal');
    let dataUrl = null;
    if (confirm) {
        const canvas = document.getElementById('sigCanvas');
        if (canvas) {
            const ctx = canvas.getContext('2d');
            const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
            let hasInk = false;
            for (let i = 3; i < px.length; i += 4) { if (px[i] > 0) { hasInk = true; break; } }
            if (!hasInk) { window.showToast('Tanda tangan masih kosong. Gambar dulu, ya!', 'error'); return; }
            dataUrl = canvas.toDataURL('image/png');
        }
    }
    if (modal) { modal.classList.remove('flex'); modal.classList.add('hidden'); }
    if (_sigCallback) { const cb = _sigCallback; _sigCallback = null; cb(dataUrl); }
};

window.injectSignatureModeUI = function (modalId, roleKey) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    if (modal.querySelector('#sigModeUI_' + roleKey)) return;

    const container = document.createElement('div');
    container.id = 'sigModeUI_' + roleKey;
    container.className = 'bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-2 my-3';
    container.innerHTML = `
        <label class="text-xs font-bold text-blue-950 block">
            <i class="fa-solid fa-signature mr-1"></i> Metode Tanda Tangan
        </label>
        <div class="flex space-x-4 text-xs">
            <label class="flex items-center space-x-1.5 cursor-pointer">
                <input type="radio" name="skp_${roleKey}_sigMode" value="qr" checked class="rounded">
                <span><i class="fa-solid fa-qrcode mr-1"></i> QR Code (Otomatis)</span>
            </label>
            <label class="flex items-center space-x-1.5 cursor-pointer">
                <input type="radio" name="skp_${roleKey}_sigMode" value="manual" class="rounded">
                <span><i class="fa-solid fa-pen-nib mr-1"></i> Tanda Tangan Manual</span>
            </label>
        </div>
        <div id="sigPreview_${roleKey}" class="hidden mt-2 p-2 bg-white rounded-lg border text-center">
            <p class="text-[10px] text-slate-500 mb-1">Preview tanda tangan:</p>
            <img id="sigImg_${roleKey}" class="max-h-16 mx-auto" alt="Tanda tangan">
        </div>
        <button type="button" id="btnDraw_${roleKey}" onclick="promptDrawSignature('${roleKey}')"
            class="hidden w-full mt-2 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold">
            <i class="fa-solid fa-pen mr-1"></i> Gambar Tanda Tangan Sekarang
        </button>
    `;
    const actionRow = modal.querySelector('.flex.justify-end.space-x-2, .flex.justify-end, .modal-actions');
    if (actionRow) actionRow.parentNode.insertBefore(container, actionRow);
    else modal.appendChild(container);

    window._tempSigData = window._tempSigData || {};
    container.querySelectorAll('input[name="skp_' + roleKey + '_sigMode"]').forEach(r => {
        r.addEventListener('change', () => {
            const isManual = r.value === 'manual' && r.checked;
            document.getElementById('btnDraw_' + roleKey).classList.toggle('hidden', !isManual);
            if (!isManual) document.getElementById('sigPreview_' + roleKey).classList.add('hidden');
        });
    });
};

window.promptDrawSignature = function (roleKey) {
    const roleLabels = { 'direktur': 'Direktur', 'ketuaTim': 'Ketua Tim Kerja', 'penyusun': 'Penyusun Laporan' };
    window.openSignatureCanvasModal(roleLabels[roleKey] || roleKey, (dataUrl) => {
        if (!dataUrl) return;
        window._tempSigData = window._tempSigData || {};
        window._tempSigData[roleKey] = dataUrl;
        const previewDiv = document.getElementById('sigPreview_' + roleKey);
        const img = document.getElementById('sigImg_' + roleKey);
        if (previewDiv && img) {
            img.src = dataUrl;
            previewDiv.classList.remove('hidden');
        }
        window.showToast('Tanda tangan tersimpan (sementara).');
    });
};

// =========================================================================
// THEME SETTINGS DRAWER & ACCESSIBILITY MENU
// =========================================================================
window.toggleThemeSettingsDrawer = function () {
    const drawer = document.getElementById('themeSettingsDrawer');
    if (!drawer) return;
    drawer.classList.toggle('translate-x-full');
};

window.applyUiTheme = function(opts = {}) {
    if (opts.mode === 'dark') {
        document.body.classList.add('bg-slate-900', 'text-slate-100');
        document.body.classList.remove('bg-slate-100', 'text-slate-800');
    } else if (opts.mode === 'light') {
        document.body.classList.add('bg-slate-100', 'text-slate-800');
        document.body.classList.remove('bg-slate-900', 'text-slate-100');
    }

    if (opts.contrast === 'high') {
        document.body.style.filter = 'contrast(1.15)';
    } else if (opts.contrast === 'normal') {
        document.body.style.filter = '';
    }

    if (opts.dir === 'rtl' || opts.dir === 'ltr') {
        document.documentElement.dir = opts.dir;
    }

    if (opts.stretch === 'toggle') {
        const main = document.getElementById('mainContent');
        if (main) main.classList.toggle('max-w-full');
    }

    if (opts.color) {
        document.documentElement.style.setProperty('--kijaro-accent', opts.color);
        document.documentElement.style.setProperty('--kijaro-primary', opts.color);
    }
};

window.resetThemeSettings = function() {
    document.body.classList.add('bg-slate-100', 'text-slate-800');
    document.body.classList.remove('bg-slate-900', 'text-slate-100');
    document.body.style.filter = '';
    document.documentElement.dir = 'ltr';
    document.documentElement.style.setProperty('--kijaro-primary', '#1d4ed8');
    document.documentElement.style.setProperty('--kijaro-primary-dark', '#1e3a8a');
    document.documentElement.style.setProperty('--kijaro-primary-light', '#eff6ff');
    document.documentElement.style.setProperty('--kijaro-accent', '#2563eb');
    window.showToast('Tema dominan biru dikembalikan ke pengaturan awal.', 'info');
};

window.toggleBrowserFullscreen = function () {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => { });
    } else {
        document.exitFullscreen?.().catch(() => { });
    }
};

const _activeAccFeatures = new Set();
const _activeAccProfiles = new Set();

window.toggleAccessibilityModal = function () {
    const modal = document.getElementById('accessibilityModal');
    if (!modal) return;
    modal.classList.toggle('hidden');
    modal.classList.toggle('flex');
};

window.toggleAccFeature = function (feat) {
    const btn = document.getElementById('accFeat_' + feat);
    if (_activeAccFeatures.has(feat)) {
        _activeAccFeatures.delete(feat);
        if (btn) btn.classList.remove('ring-2', 'ring-blue-600', 'bg-blue-50');
    } else {
        _activeAccFeatures.add(feat);
        if (btn) btn.classList.add('ring-2', 'ring-blue-600', 'bg-blue-50');
    }

    if (feat === 'bigText') {
        document.body.style.fontSize = _activeAccFeatures.has('bigText') ? '112%' : '';
    } else if (feat === 'spacing') {
        document.body.style.letterSpacing = _activeAccFeatures.has('spacing') ? '0.04em' : '';
    } else if (feat === 'lineHeight') {
        document.body.style.lineHeight = _activeAccFeatures.has('lineHeight') ? '1.8' : '';
    } else if (feat === 'saturation') {
        document.body.style.filter = _activeAccFeatures.has('saturation') ? 'saturate(1.6)' : '';
    } else if (feat === 'smartContrast') {
        document.body.style.filter = _activeAccFeatures.has('smartContrast') ? 'contrast(1.15) brightness(1.03)' : '';
    } else if (feat === 'tts' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        if (_activeAccFeatures.has('tts')) {
            const txt = (document.getElementById('mainContent')?.innerText || document.body.innerText || '').slice(0, 800);
            if (txt) window.speechSynthesis.speak(new SpeechSynthesisUtterance(txt));
        }
    }
};

window.toggleAccProfile = function (profile) {
    const btn = document.getElementById('accProf_' + profile);
    const isActive = _activeAccProfiles.has(profile);
    if (isActive) {
        _activeAccProfiles.delete(profile);
        if (btn) btn.classList.remove('ring-2', 'ring-blue-600', 'bg-blue-50');
        if (profile === 'adhd') document.body.classList.remove('acc-adhd-mask');
    } else {
        _activeAccProfiles.add(profile);
        if (btn) btn.classList.add('ring-2', 'ring-blue-600', 'bg-blue-50');
        if (profile === 'adhd') document.body.classList.add('acc-adhd-mask');
    }
};

window.resetAllAccessibility = function () {
    _activeAccFeatures.clear();
    _activeAccProfiles.clear();
    document.body.style.fontSize = '';
    document.body.style.letterSpacing = '';
    document.body.style.lineHeight = '';
    document.body.style.filter = '';
    document.body.classList.remove('acc-adhd-mask');
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    document.querySelectorAll('#accessibilityModal button[id^="accFeat_"], #accessibilityModal button[id^="accProf_"]').forEach(el => {
        el.classList.remove('ring-2', 'ring-blue-600', 'bg-blue-50');
    });
    window.showToast('Seluruh pengaturan aksesibilitas telah direset.', 'info');
};

document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'u') {
        e.preventDefault();
        window.toggleAccessibilityModal();
    }
});
