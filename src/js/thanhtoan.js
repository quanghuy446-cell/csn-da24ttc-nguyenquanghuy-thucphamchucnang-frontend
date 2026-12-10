if (localStorage.getItem('isLoggedIn') !== 'true') {
    window.location.href = `dangnhap.html?redirect=${encodeURIComponent(window.location.href)}`;
}

const API_V2_BASE = 'https://provinces.open-api.vn/api/v2';
const provinceSelect = document.getElementById('provinceSelect');
const wardSelect = document.getElementById('wardSelect');
const relProvinceSelect = document.getElementById('relProvinceSelect');
const relWardSelect = document.getElementById('relWardSelect');
const apiErrorText = document.getElementById('apiErrorText');
const checkoutAlert = document.getElementById('checkoutAlert');
let currentGrandTotal = 0;

function getLoggedInAccountRecord() {
    const email = (getCurrentUserEmail() || '').trim().toLowerCase();
    if (!email) return null;
    const users = JSON.parse(localStorage.getItem('usersList')) || [];
    return users.find(u => (u.email || '').trim().toLowerCase() === email) || null;
}

function isRelativeDeliveryMode() {
    return Boolean(document.getElementById('deliveryRelative')?.checked);
}

function toggleDeliveryMode() {
    const isRel = isRelativeDeliveryMode();
    const selfSec = document.getElementById('selfDeliverySection');
    const relSec = document.getElementById('relativeDeliverySection');
    const lblSelf = document.getElementById('labelDeliverySelf');
    const lblRel = document.getElementById('labelDeliveryRelative');
    if (selfSec) selfSec.style.display = isRel ? 'none' : 'block';
    if (relSec) relSec.style.display = isRel ? 'block' : 'none';
    if (lblSelf) lblSelf.classList.toggle('active', !isRel);
    if (lblRel) lblRel.classList.toggle('active', isRel);
    closeAllLocationPickers();
    hideCheckoutError();
    updateBankTransferNote();
}

function showCheckoutError(msg) {
    checkoutAlert.textContent = msg;
    checkoutAlert.classList.remove('d-none');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideCheckoutError() {
    checkoutAlert.classList.add('d-none');
}

const VIETQR_CONFIG = {
    bankBin: '970422',
    accountNo: '04005544744006',
    accountName: 'NGUYEN QUANG HUY',
    template: 'compact2',
    fallbackImg: '../assets/images/qr-thanhtoan.jpg'
};

const QR_EXPIRE_SECONDS = 15 * 60;
let lastCartSignature = '';
let currentTransferRef = '';
let qrExpiresAt = 0;
let qrCountdownInterval = null;
let isQrExpired = false;

function getShortAccountTag() {
    const email = (getCurrentUserEmail() || document.getElementById('cusEmail')?.value || 'guest').trim().toLowerCase();
    let h = 2166136261;
    for (let i = 0; i < email.length; i++) {
        h ^= email.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return 'U' + ((h >>> 0) % 1296).toString(36).toUpperCase().padStart(2, '0');
}

function getUniqueTransferContent(forceNew = false) {
    const items = getCartItems();
    const userTag = getShortAccountTag();
    const sig = userTag + '|' + currentGrandTotal + '|' + items.map(it => `${it.id}x${it.qty}`).join('|');
    if (forceNew || !currentTransferRef || sig !== lastCartSignature) {
        lastCartSignature = sig;
        const now = new Date();
        const yy = String(now.getFullYear()).slice(-2);
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const datePart = `${yy}${mm}${dd}`;
        const existingCodes = new Set(
            (JSON.parse(localStorage.getItem('ordersList')) || [])
                .flatMap(o => [String(o.orderCode || ''), String(o.transferNote || '')])
                .map(s => s.replace(/^#/, '').toUpperCase())
        );
        if (currentTransferRef) existingCodes.add(currentTransferRef.toUpperCase());
        let candidate = '';
        do {
            const seq = (window.crypto && window.crypto.getRandomValues)
                ? (window.crypto.getRandomValues(new Uint32Array(1))[0] % 900 + 100)
                : Math.floor(100 + Math.random() * 900);
            candidate = `DH${datePart}${seq}`;
        } while (existingCodes.has(candidate));
        currentTransferRef = candidate;
        qrExpiresAt = Date.now() + QR_EXPIRE_SECONDS * 1000;
        isQrExpired = false;
    }
    return currentTransferRef;
}

function stopQrCountdown() {
    if (qrCountdownInterval) {
        clearInterval(qrCountdownInterval);
        qrCountdownInterval = null;
    }
}

function setQrAutoStatus(mode, message) {
    const bar = document.getElementById('qrAutoStatusBar');
    const spinner = document.getElementById('qrStatusSpinner');
    const check = document.getElementById('qrStatusCheck');
    const txt = document.getElementById('qrStatusText');
    const demoBtn = document.getElementById('btnDemoBankPaid');
    if (!bar) return;
    bar.classList.remove('is-paid', 'is-expired');
    if (mode === 'paid') {
        bar.classList.add('is-paid');
        if (spinner) spinner.classList.add('d-none');
        if (check) check.classList.remove('d-none');
        if (demoBtn) demoBtn.disabled = true;
    } else if (mode === 'expired') {
        bar.classList.add('is-expired');
        if (spinner) spinner.classList.add('d-none');
        if (check) check.classList.add('d-none');
        if (demoBtn) demoBtn.disabled = true;
    } else {
        if (spinner) spinner.classList.remove('d-none');
        if (check) check.classList.add('d-none');
        if (demoBtn) demoBtn.disabled = false;
    }
    if (txt && message) txt.textContent = message;
}

function renderQrCountdownState() {
    const wrap = document.getElementById('qrCountdownWrap');
    const textEl = document.getElementById('qrCountdownText');
    const imgEl = document.getElementById('qrModalImg');
    const overlay = document.getElementById('qrExpiredOverlay');
    if (!qrExpiresAt) qrExpiresAt = Date.now() + QR_EXPIRE_SECONDS * 1000;

    const remainingMs = Math.max(0, qrExpiresAt - Date.now());
    const remainingSec = Math.ceil(remainingMs / 1000);
    const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
    const secs = String(remainingSec % 60).padStart(2, '0');

    if (textEl) textEl.textContent = `${mins}:${secs}`;

    if (remainingSec <= 0) {
        isQrExpired = true;
        stopQrCountdown();
        if (wrap) {
            wrap.classList.remove('is-warning');
            wrap.classList.add('is-expired');
        }
        if (imgEl) {
            imgEl.style.filter = 'blur(5px)';
            imgEl.style.opacity = '0.35';
        }
        if (overlay) {
            overlay.classList.remove('d-none');
            overlay.classList.add('d-flex');
        }
        setQrAutoStatus('expired', 'Mã QR đã hết hiệu lực. Vui lòng tạo mã mới để tiếp tục thanh toán.');
    } else {
        const wasExpired = isQrExpired;
        isQrExpired = false;
        const isLow = remainingSec <= 120;
        if (wrap) {
            wrap.classList.remove('is-expired');
            wrap.classList.toggle('is-warning', isLow);
        }
        if (imgEl) {
            imgEl.style.filter = 'none';
            imgEl.style.opacity = '1';
        }
        if (overlay) {
            overlay.classList.add('d-none');
            overlay.classList.remove('d-flex');
        }
        if (wasExpired) {
            setQrAutoStatus('waiting', 'Đang chờ thanh toán... Hệ thống sẽ tự động xác nhận ngay khi nhận được tiền.');
        }
    }
}

function startQrCountdown() {
    stopQrCountdown();
    renderQrCountdownState();
    if (!isQrExpired) {
        qrCountdownInterval = setInterval(renderQrCountdownState, 1000);
    }
}

const PAYOS_GAS_URL = 'https://script.google.com/macros/s/AKfycbwXRFa3ROlXcfMf0Y89oRQL9Yjpj_xxH2sZrM7c28miSmKV9624PstVHNv5ohBq2R9bsg/exec';
let activePayOsOrderCode = null;
let activePayOsSignature = '';
let payOsPollInterval = null;
let payOsModeActive = false;

function stopPayOsPolling() {
    if (payOsPollInterval) {
        clearInterval(payOsPollInterval);
        payOsPollInterval = null;
    }
}

function startPayOsPolling(orderCode) {
    stopPayOsPolling();
    if (!orderCode) return;
    payOsPollInterval = setInterval(async () => {
        if (isQrExpired || isSimulatingPayment) {
            stopPayOsPolling();
            return;
        }
        try {
            const statusUrl = `${PAYOS_GAS_URL}?action=status&orderCode=${encodeURIComponent(orderCode)}&_t=${Date.now()}`;
            const res = await fetch(statusUrl);
            if (!res.ok) return;
            const json = await res.json();
            const st = String(json?.data?.status || '').toUpperCase();
            if (st === 'PAID') {
                stopPayOsPolling();
                stopQrCountdown();
                isSimulatingPayment = true;
                setQrAutoStatus('paid', 'Đã nhận thanh toán thật từ ngân hàng! Đang tự động hoàn tất đơn hàng...');
                setTimeout(() => {
                    isSimulatingPayment = false;
                    confirmBankTransferDone();
                }, 900);
            } else if (st === 'EXPIRED' || st === 'CANCELLED') {
                stopPayOsPolling();
                qrExpiresAt = Date.now() - 1000;
                renderQrCountdownState();
            }
        } catch (err) {
            // Ignore transient polling errors
        }
    }, 3000);
}

async function initPayOsPaymentSession(forceNew = false) {
    const amount = Math.max(0, Math.round(Number(currentGrandTotal) || 0));
    if (amount < 2000) return;
    const sessionSig = `${currentTransferRef}|${amount}`;
    if (!forceNew && payOsModeActive && activePayOsOrderCode && activePayOsSignature === sessionSig && !isQrExpired) {
        startPayOsPolling(activePayOsOrderCode);
        return;
    }

    stopPayOsPolling();
    payOsModeActive = false;
    setQrAutoStatus('waiting', 'Đang tạo mã VietQR thanh toán...');

    const numericCode = Number(String(Date.now()).slice(-9));
    const shortDesc = String(currentTransferRef || `DH${numericCode}`).slice(0, 9);

    try {
        const qs = new URLSearchParams({
            action: 'create',
            amount: String(amount),
            orderCode: String(numericCode),
            description: shortDesc,
            returnUrl: window.location.href,
            cancelUrl: window.location.href
        });
        const res = await fetch(`${PAYOS_GAS_URL}?${qs.toString()}`);
        const json = await res.json();
        if (res.ok && json && json.code === '00' && json.data) {
            const d = json.data;
            payOsModeActive = true;
            activePayOsOrderCode = d.orderCode;
            activePayOsSignature = sessionSig;

            const accNoEl = document.getElementById('qrModalAccountNo');
            const accNameEl = document.getElementById('qrModalAccountName');
            const modalAmt = document.getElementById('qrModalAmount');
            const modalContent = document.getElementById('qrModalContent');
            const hintContent = document.getElementById('bankTransferContent');
            const qrModalImg = document.getElementById('qrModalImg');

            if (accNoEl && d.accountNumber) accNoEl.textContent = d.accountNumber;
            if (accNameEl && d.accountName) accNameEl.textContent = d.accountName;
            if (modalAmt && d.amount) modalAmt.textContent = Number(d.amount).toLocaleString('vi-VN') + 'đ';
            if (modalContent && d.description) modalContent.textContent = d.description;
            if (hintContent && d.description) hintContent.textContent = d.description;
            if (qrModalImg) {
                const bin = d.bin || VIETQR_CONFIG.bankBin;
                const acc = d.accountNumber || VIETQR_CONFIG.accountNo;
                const accName = d.accountName || VIETQR_CONFIG.accountName;
                const params = new URLSearchParams({
                    amount: String(d.amount || amount),
                    addInfo: d.description || shortDesc,
                    accountName: accName
                });
                qrModalImg.dataset.fallbackUsed = '0';
                qrModalImg.src = `https://img.vietqr.io/image/${bin}-${acc}-${VIETQR_CONFIG.template}.png?${params.toString()}`;
            }
            if (d.expiredAt) {
                qrExpiresAt = Number(d.expiredAt) * 1000;
            } else {
                qrExpiresAt = Date.now() + QR_EXPIRE_SECONDS * 1000;
            }
            startQrCountdown();
            setQrAutoStatus('waiting', 'Đã tạo mã VietQR thành công. Sau khi chuyển khoản, hệ thống sẽ tự động xác nhận đơn hàng.');
            startPayOsPolling(d.orderCode);
            return;
        }
        setQrAutoStatus('waiting', 'Không thể tạo mã thanh toán tự động lúc này. Vui lòng thử lại hoặc chọn thanh toán khi nhận hàng (COD).');
    } catch (err) {
        setQrAutoStatus('waiting', 'Kết nối thanh toán trực tuyến đang tạm gián đoạn. Vui lòng thử lại hoặc chọn thanh toán khi nhận hàng (COD).');
    }
}

function regenerateBankQr() {
    stopPayOsPolling();
    activePayOsOrderCode = null;
    activePayOsSignature = '';
    payOsModeActive = false;
    getUniqueTransferContent(true);
    updateBankTransferNote();
    startQrCountdown();
    initPayOsPaymentSession(true);
    showSiteToast('Đã tạo mã QR thanh toán mới (hiệu lực 15 phút).');
}

function buildVietQrUrl(amount, addInfo) {
    const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
    const asciiInfo = normalizeSearchText(addInfo || 'ATM DONHANG').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 40) || 'ATM DONHANG';
    const params = new URLSearchParams({
        amount: String(safeAmount),
        addInfo: asciiInfo,
        accountName: VIETQR_CONFIG.accountName
    });
    return `https://img.vietqr.io/image/${VIETQR_CONFIG.bankBin}-${VIETQR_CONFIG.accountNo}-${VIETQR_CONFIG.template}.png?${params.toString()}`;
}

function handleQrFallback(imgEl, fallbackTextId) {
    if (!imgEl) return;
    if (imgEl.dataset.fallbackUsed !== '1') {
        imgEl.dataset.fallbackUsed = '1';
        imgEl.src = VIETQR_CONFIG.fallbackImg;
        return;
    }
    imgEl.style.display = 'none';
    if (fallbackTextId) {
        const t = document.getElementById(fallbackTextId);
        if (t) t.style.display = 'block';
    }
}

function updateBankTransferNote() {
    const el = document.getElementById('bankTransferContent');
    const modalAmt = document.getElementById('qrModalAmount');
    const modalContent = document.getElementById('qrModalContent');
    const qrModalImg = document.getElementById('qrModalImg');
    const noteText = getUniqueTransferContent();
    if (el) el.textContent = noteText;
    if (modalAmt) modalAmt.textContent = currentGrandTotal.toLocaleString('vi-VN') + 'đ';
    if (modalContent) modalContent.textContent = noteText;
    if (!payOsModeActive) {
        const qrUrl = buildVietQrUrl(currentGrandTotal, noteText);
        if (qrModalImg) {
            qrModalImg.dataset.fallbackUsed = '0';
            qrModalImg.src = qrUrl;
        }
    }
}

function openBankQrModal() {
    updateBankTransferNote();
    startQrCountdown();
    const modalEl = document.getElementById('bankPaymentModal');
    if (!bankPaymentModalInstance && modalEl) {
        bankPaymentModalInstance = new bootstrap.Modal(modalEl);
        modalEl.addEventListener('hidden.bs.modal', () => {
            stopQrCountdown();
            stopPayOsPolling();
            if (typeof unlockBodyScrollIfNoModal === 'function') unlockBodyScrollIfNoModal();
        });
    }
    if (bankPaymentModalInstance) bankPaymentModalInstance.show();
    initPayOsPaymentSession(false);
}

function copyBankAccount() {
    const accNo = (document.getElementById('qrModalAccountNo')?.textContent || VIETQR_CONFIG.accountNo).trim();
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(accNo).catch(() => {});
    }
    showSiteToast(`Đã sao chép số tài khoản ${accNo}.`);
}

function copyTransferContent() {
    const txt = (document.getElementById('qrModalContent')?.textContent || document.getElementById('bankTransferContent')?.textContent || '').trim();
    if (txt && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).catch(() => {});
    }
    showSiteToast(`Đã sao chép nội dung chuyển khoản: ${txt}`);
}

function isShippingInfoComplete() {
    if (isRelativeDeliveryMode()) {
        const rName = (document.getElementById('relName')?.value || '').trim();
        const rPhone = (document.getElementById('relPhone')?.value || '').trim();
        const rStreet = (document.getElementById('relStreetAddress')?.value || '').trim();
        const rProv = relProvinceSelect ? relProvinceSelect.value : '';
        const rWard = relWardSelect ? relWardSelect.value : '';
        return rName.length >= 2 && isValidVietnamPhone10(rPhone) && Boolean(rProv) && Boolean(rWard) && rStreet.length > 0;
    }
    const name = (document.getElementById('cusName')?.value || '').trim();
    const phone = (document.getElementById('cusPhone')?.value || '').trim();
    const email = (document.getElementById('cusEmail')?.value || '').trim();
    const street = (document.getElementById('streetAddress')?.value || '').trim();
    const provinceVal = provinceSelect ? provinceSelect.value : '';
    const wardVal = wardSelect ? wardSelect.value : '';
    return (
        name.length >= 2 &&
        isValidVietnamPhone10(phone) &&
        isValidEmailStrict(email) &&
        Boolean(provinceVal) &&
        Boolean(wardVal) &&
        street.length > 0
    );
}

function updatePaymentMethodLockState() {
    // Kept for form listeners; validation runs on selecting bank transfer or submitting
}

function toggleBankInfo(fromBankClick = false) {
    const bankRadio = document.getElementById('bank');
    const codRadio = document.getElementById('cod');
    const codWrap = document.getElementById('codOptionWrap');
    const bankWrap = document.getElementById('bankOptionWrap');
    const isBank = bankRadio && bankRadio.checked;

    if (isBank && fromBankClick && !isShippingInfoComplete()) {
        if (codRadio) codRadio.checked = true;
        if (codWrap) codWrap.classList.add('active');
        if (bankWrap) bankWrap.classList.remove('active');
        showCheckoutError('Vui lòng điền đầy đủ thông tin giao hàng trước khi chọn chuyển khoản ngân hàng.');
        const hint = document.getElementById('bankSelectedHint');
        if (hint) hint.style.setProperty('display', 'none', 'important');
        const btn = document.getElementById('btnSubmitOrder');
        if (btn) btn.textContent = 'Đặt hàng';
        return;
    }

    if (codWrap) codWrap.classList.toggle('active', !isBank);
    if (bankWrap) bankWrap.classList.toggle('active', isBank);
    hideCheckoutError();
    updateBankTransferNote();
    const hint = document.getElementById('bankSelectedHint');
    if (hint) {
        hint.style.setProperty('display', isBank ? 'flex' : 'none', 'important');
    }
    const btn = document.getElementById('btnSubmitOrder');
    if (btn) btn.textContent = isBank ? 'Tiếp tục quét QR thanh toán' : 'Đặt hàng';

    if (isBank && fromBankClick) {
        submitOrder();
    }
}

// ==========================================================================
// BỘ CHỌN TỈNH/TP & PHƯỜNG/XÃ 2 TAB (TỈNH / TP | PHƯỜNG / XÃ)
// ==========================================================================
let cachedProvincesList = [];
const cachedWardsByProvince = {};
const locState = {
    self: { provinceCode: '', provinceName: '', wardCode: '', wardName: '', activeTab: 'province', query: '' },
    rel: { provinceCode: '', provinceName: '', wardCode: '', wardName: '', activeTab: 'province', query: '' }
};

function getLocIds(scope) {
    return scope === 'rel'
        ? { wrap: 'relLocWrap', trigger: 'relLocTrigger', label: 'relLocLabel', panel: 'relLocPanel', tabProv: 'relTabProv', tabWard: 'relTabWard', search: 'relLocSearch', list: 'relLocList', provInput: 'relProvinceSelect', wardInput: 'relWardSelect' }
        : { wrap: 'selfLocWrap', trigger: 'selfLocTrigger', label: 'selfLocLabel', panel: 'selfLocPanel', tabProv: 'selfTabProv', tabWard: 'selfTabWard', search: 'selfLocSearch', list: 'selfLocList', provInput: 'provinceSelect', wardInput: 'wardSelect' };
}

function syncLocHiddenInputs(scope) {
    const ids = getLocIds(scope);
    const st = locState[scope];
    const pIn = document.getElementById(ids.provInput);
    const wIn = document.getElementById(ids.wardInput);
    if (pIn) pIn.value = st.provinceCode || '';
    if (wIn) wIn.value = st.wardCode || '';

    const trig = document.getElementById(ids.trigger);
    const lbl = document.getElementById(ids.label);
    const tabWard = document.getElementById(ids.tabWard);
    if (tabWard) tabWard.disabled = !st.provinceCode;

    if (lbl && trig) {
        if (st.provinceName && st.wardName) {
            lbl.textContent = `${st.wardName}, ${st.provinceName}`;
            trig.classList.remove('is-placeholder');
        } else if (st.provinceName) {
            lbl.textContent = `${st.provinceName} — chọn Phường/Xã`;
            trig.classList.remove('is-placeholder');
        } else {
            lbl.textContent = 'Tỉnh/TP, Phường/Xã';
            trig.classList.add('is-placeholder');
        }
    }
}

function closeAllLocationPickers() {
    ['self', 'rel'].forEach(scope => {
        const ids = getLocIds(scope);
        document.getElementById(ids.panel)?.classList.remove('open');
        document.getElementById(ids.trigger)?.classList.remove('open');
    });
}

function toggleLocationPicker(scope) {
    const ids = getLocIds(scope);
    const panel = document.getElementById(ids.panel);
    const trigger = document.getElementById(ids.trigger);
    if (!panel || !trigger) return;
    const willOpen = !panel.classList.contains('open');
    closeAllLocationPickers();
    if (willOpen) {
        panel.classList.add('open');
        trigger.classList.add('open');
        const searchEl = document.getElementById(ids.search);
        if (searchEl) searchEl.value = '';
        locState[scope].query = '';
        switchLocTab(scope, locState[scope].provinceCode && !locState[scope].wardCode ? 'ward' : 'province');
        setTimeout(() => searchEl?.focus(), 40);
    }
}

function switchLocTab(scope, tab) {
    const st = locState[scope];
    if (tab === 'ward' && !st.provinceCode) return;
    st.activeTab = tab;
    st.query = '';
    const ids = getLocIds(scope);
    const searchEl = document.getElementById(ids.search);
    if (searchEl) searchEl.value = '';
    document.getElementById(ids.tabProv)?.classList.toggle('active', tab === 'province');
    document.getElementById(ids.tabWard)?.classList.toggle('active', tab === 'ward');
    renderLocList(scope);
}

function filterLocList(scope, val) {
    locState[scope].query = val || '';
    renderLocList(scope);
}

function renderLocList(scope) {
    const ids = getLocIds(scope);
    const listEl = document.getElementById(ids.list);
    if (!listEl) return;
    const st = locState[scope];
    const q = normalizeSearchText(st.query);

    if (st.activeTab === 'province') {
        const filtered = q
            ? cachedProvincesList.filter(p => normalizeSearchText(p.name).includes(q))
            : cachedProvincesList;
        if (filtered.length === 0) {
            listEl.innerHTML = '<div class="p-3 text-center text-muted small">Không tìm thấy Tỉnh / TP phù hợp.</div>';
            return;
        }
        listEl.innerHTML = filtered.map(p => `
            <button type="button" class="ck-loc-item ${String(st.provinceCode) === String(p.code) ? 'selected' : ''}" onclick="selectLocProvince('${scope}', '${p.code}')">
                <span>${p.name}</span>
                ${String(st.provinceCode) === String(p.code) ? '<span class="text-success fw-bold">&#10003;</span>' : ''}
            </button>
        `).join('');
    } else {
        const wards = cachedWardsByProvince[st.provinceCode] || [];
        const filtered = q
            ? wards.filter(w => normalizeSearchText(w.name).includes(q))
            : wards;
        if (filtered.length === 0) {
            listEl.innerHTML = '<div class="p-3 text-center text-muted small">Không tìm thấy Phường / Xã phù hợp.</div>';
            return;
        }
        listEl.innerHTML = filtered.map(w => `
            <button type="button" class="ck-loc-item ${String(st.wardCode) === String(w.code) ? 'selected' : ''}" onclick="selectLocWard('${scope}', '${w.code}')">
                <span>${w.name}</span>
                ${String(st.wardCode) === String(w.code) ? '<span class="text-success fw-bold">&#10003;</span>' : ''}
            </button>
        `).join('');
    }
}

async function fetchWardsList(provinceCode) {
    if (!provinceCode) return [];
    if (Array.isArray(cachedWardsByProvince[provinceCode])) return cachedWardsByProvince[provinceCode];
    let wards = [];
    const res = await fetch(`${API_V2_BASE}/p/${provinceCode}?depth=2`);
    if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.wards)) wards = data.wards;
    }
    if (wards.length === 0) {
        const resW = await fetch(`${API_V2_BASE}/w/?province=${provinceCode}`);
        if (resW.ok) wards = await resW.json();
    }
    cachedWardsByProvince[provinceCode] = wards;
    return wards;
}

async function selectLocProvince(scope, code) {
    const prov = cachedProvincesList.find(p => String(p.code) === String(code));
    if (!prov) return;
    const st = locState[scope];
    st.provinceCode = String(prov.code);
    st.provinceName = prov.name;
    st.wardCode = '';
    st.wardName = '';
    syncLocHiddenInputs(scope);

    const ids = getLocIds(scope);
    const listEl = document.getElementById(ids.list);
    if (listEl) listEl.innerHTML = '<div class="p-3 text-center text-muted small">Đang tải Phường / Xã...</div>';
    try {
        await fetchWardsList(st.provinceCode);
        switchLocTab(scope, 'ward');
    } catch (_) {
        if (apiErrorText) {
            apiErrorText.textContent = 'Không thể tải danh sách Phường/Xã, vui lòng thử lại.';
            apiErrorText.style.display = 'block';
        }
    }
}

function selectLocWard(scope, code) {
    const st = locState[scope];
    const wards = cachedWardsByProvince[st.provinceCode] || [];
    const ward = wards.find(w => String(w.code) === String(code));
    if (!ward) return;
    st.wardCode = String(ward.code);
    st.wardName = ward.name;
    syncLocHiddenInputs(scope);
    closeAllLocationPickers();
    updatePaymentMethodLockState();
}

document.addEventListener('click', function (e) {
    if (!e.target.closest('.ck-loc-wrap')) {
        closeAllLocationPickers();
    }
});

async function loadProvincesV2() {
    try {
        if (apiErrorText) apiErrorText.style.display = 'none';
        const res = await fetch(`${API_V2_BASE}/p/`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        cachedProvincesList = await res.json();
        renderLocList('self');
        renderLocList('rel');
    } catch (err) {
        if (apiErrorText) {
            apiErrorText.textContent = 'Không thể tải danh sách Tỉnh/Thành phố, vui lòng kiểm tra kết nối mạng.';
            apiErrorText.style.display = 'block';
        }
    }
}

async function prefillCheckoutFromAccount() {
    const acc = getLoggedInAccountRecord();
    const loggedEmail = getCurrentUserEmail() || '';
    const loggedName = localStorage.getItem('username') || '';
    const noteEl = document.getElementById('accountAutoFillNote');

    document.getElementById('cusName').value = (acc && acc.username) || loggedName || '';
    document.getElementById('cusEmail').value = (acc && acc.email) || loggedEmail || '';
    document.getElementById('cusPhone').value = (acc && acc.phone) || '';
    document.getElementById('streetAddress').value = (acc && acc.street) || '';

    if (acc && acc.provinceCode) {
        const prov = cachedProvincesList.find(p => String(p.code) === String(acc.provinceCode));
        locState.self.provinceCode = String(acc.provinceCode);
        locState.self.provinceName = (prov && prov.name) || acc.provinceName || '';
        try {
            const wards = await fetchWardsList(locState.self.provinceCode);
            if (acc.wardCode) {
                const ward = wards.find(w => String(w.code) === String(acc.wardCode));
                locState.self.wardCode = String(acc.wardCode);
                locState.self.wardName = (ward && ward.name) || acc.wardName || '';
            }
        } catch (_) {}
        syncLocHiddenInputs('self');
    }

    if (noteEl) {
        if (acc && acc.phone && acc.street && acc.provinceCode) {
            noteEl.className = 'alert alert-success py-2 px-3 small mb-3 rounded-3 border-0';
            noteEl.textContent = 'Thông tin giao hàng đã được điền sẵn tự động từ tài khoản của bạn.';
        } else {
            noteEl.className = 'alert alert-warning py-2 px-3 small mb-3 rounded-3 border-0';
            noteEl.textContent = 'Tài khoản chưa có đầy đủ số điện thoại hoặc địa chỉ. Vui lòng bổ sung bên dưới, hệ thống sẽ tự lưu cho lần mua sau.';
        }
    }
}

let cartItems = [];
const summaryList = document.getElementById('summaryItemsList');
const btnSubmitOrder = document.getElementById('btnSubmitOrder');
let subTotal = 0;

function updateCheckoutItemQty(index, delta) {
    const items = getCartItems();
    if (!items[index]) return;
    const item = items[index];
    const inventory = initInventoryCommon();
    const prod = inventory.find(p => p.id === item.id || p.name === item.name);
    const maxStock = prod ? (parseInt(prod.stock) || 99) : 99;
    const nextQty = (parseInt(item.qty) || 1) + delta;
    if (nextQty <= 0) {
        items.splice(index, 1);
    } else if (nextQty > maxStock) {
        showSiteToast(`Kho chỉ còn ${maxStock} sản phẩm cho mặt hàng này.`, true);
        return;
    } else {
        item.qty = nextQty;
    }
    saveCartItems(items);
    renderCheckoutSummary();
}

function removeCheckoutItem(index) {
    const items = getCartItems();
    if (!items[index]) return;
    items.splice(index, 1);
    saveCartItems(items);
    renderCheckoutSummary();
    showSiteToast('Đã xóa sản phẩm khỏi giỏ hàng.');
}

function applyCheckoutManualVoucher() {
    const input = document.getElementById('checkoutManualVoucherInput');
    const fb = document.getElementById('checkoutVoucherFeedback');
    const code = (input?.value || '').trim().toUpperCase();
    if (!code) {
        if (fb) {
            fb.className = 'small mt-2 text-danger';
            fb.textContent = 'Vui lòng nhập mã khuyến mãi.';
            fb.style.display = 'block';
        }
        return;
    }
    const baseShippingFee = (subTotal > 0 && subTotal < 500000) ? 30000 : 0;
    const res = evaluateVoucher(code, subTotal, baseShippingFee);
    if (!res.valid) {
        if (fb) {
            fb.className = 'small mt-2 text-danger';
            fb.textContent = res.message;
            fb.style.display = 'block';
        }
        return;
    }
    saveVoucherToWallet(code);
    setAppliedVoucherCode(code);
    if (input) input.value = '';
    if (fb) fb.style.display = 'none';
    renderCheckoutSummary();
    showSiteToast(res.message);
}

function renderCheckoutSummary() {
    cartItems = getCartItems();
    subTotal = 0;
    summaryList.innerHTML = '';
    const totalCountQty = cartItems.reduce((s, it) => s + (parseInt(it.qty) || 1), 0);
    const countBadge = document.getElementById('summaryItemCount');
    if (countBadge) countBadge.textContent = `${totalCountQty} SP`;
    if (cartItems.length === 0) {
        summaryList.innerHTML = `<p class="text-muted small mb-0">Chưa có sản phẩm nào trong giỏ hàng. <a href="sanpham.html" class="fw-semibold text-success">Chọn mua ngay</a></p>`;
        btnSubmitOrder.disabled = true;
    } else {
        btnSubmitOrder.disabled = false;
        cartItems.forEach((item, idx) => {
            const qty = parseInt(item.qty) || 1;
            const price = parseInt(item.price) || 0;
            const lineTotal = qty * price;
            subTotal += lineTotal;

            summaryList.innerHTML += `
                <div class="ck-cart-row">
                    <img src="${item.img}" class="ck-cart-thumb" alt="${item.name}">
                    <div class="flex-grow-1 min-w-0">
                        <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                            <div class="ck-cart-name" title="${item.name}">${item.name}</div>
                            <button type="button" class="ck-cart-trash" onclick="removeCheckoutItem(${idx})" title="Xóa sản phẩm" aria-label="Xóa sản phẩm">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                            </button>
                        </div>
                        <div class="d-flex justify-content-between align-items-center gap-2">
                            <span class="fw-bold text-dark" style="font-size: 0.92rem;">${lineTotal.toLocaleString('vi-VN')}<u>đ</u></span>
                            <div class="ck-qty-stepper">
                                <button type="button" onclick="updateCheckoutItemQty(${idx}, -1)" aria-label="Giảm số lượng" ${qty <= 1 ? 'disabled' : ''}>&minus;</button>
                                <span>${qty}</span>
                                <button type="button" onclick="updateCheckoutItemQty(${idx}, 1)" aria-label="Tăng số lượng">+</button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });
    }

    const baseShippingFee = (subTotal > 0 && subTotal < 500000) ? 30000 : 0;
    const code = getAppliedVoucherCode();
    const discRow = document.getElementById('checkoutDiscountRow');
    let discount = 0;
    let shippingDiscount = 0;
    let appliedEval = null;

    if (code) {
        const res = evaluateVoucher(code, subTotal, baseShippingFee);
        appliedEval = res;
        if (res.valid) {
            discount = res.discount;
            shippingDiscount = res.shippingDiscount;
        }
    }

    const voucherBoxEl = document.getElementById('checkoutVoucherBox');
    if (voucherBoxEl) {
        const hasValid = Boolean(code && appliedEval && appliedEval.valid);
        voucherBoxEl.innerHTML = `
            <button type="button" class="ck-voucher-pick-btn ${hasValid ? 'has-code' : ''}" onclick="openCheckoutVoucherPicker(${subTotal}, ${baseShippingFee})">
                <span class="d-inline-flex align-items-center gap-2 text-truncate">
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/></svg>
                    <span>${hasValid ? `${code} (-${appliedEval.totalSavings.toLocaleString('vi-VN')}đ)` : 'Chọn mã'}</span>
                </span>
                <span class="fs-6">&rsaquo;</span>
            </button>
            ${hasValid ? `<div class="d-flex justify-content-between align-items-center mb-2 px-1"><span class="text-success fw-semibold" style="font-size: 11.5px;">&#10003; ${appliedEval.message}</span><button type="button" class="btn btn-link btn-sm p-0 text-danger text-decoration-none fw-semibold" style="font-size: 11.5px;" onclick="clearCheckoutVoucher()">Bỏ mã</button></div>` : ''}
        `;
    }

    if (discount > 0) {
        discRow.style.display = 'flex';
        document.getElementById('checkoutDiscountText').textContent = `-${discount.toLocaleString('vi-VN')}đ`;
    } else {
        discRow.style.display = 'none';
    }

    const afterDiscount = Math.max(0, subTotal - discount);
    const shippingFee = Math.max(0, baseShippingFee - shippingDiscount);
    currentGrandTotal = afterDiscount + shippingFee;

    document.getElementById('summarySubTotal').textContent = subTotal.toLocaleString('vi-VN') + 'đ';
    const shipTextEl = document.getElementById('shippingFeeText');
    if (shippingFee === 0 && shippingDiscount > 0) {
        shipTextEl.innerHTML = `<span class="text-decoration-line-through text-muted small me-1">30.000đ</span>Miễn phí`;
        shipTextEl.className = 'fw-semibold text-success';
    } else {
        shipTextEl.textContent = shippingFee === 0 ? 'Miễn phí' : shippingFee.toLocaleString('vi-VN') + 'đ';
        shipTextEl.className = shippingFee === 0 ? 'fw-semibold text-success' : 'fw-semibold text-dark';
    }
    document.getElementById('summaryFinalTotal').innerHTML = `${currentGrandTotal.toLocaleString('vi-VN')}<u>đ</u>`;
    updateBankTransferNote();
}

function openCheckoutVoucherPicker(subTotalVal, shipFeeVal) {
    openVoucherPickerModal(subTotalVal, shipFeeVal, renderCheckoutSummary);
}

function clearCheckoutVoucher() {
    clearAppliedVoucherCode();
    renderCheckoutSummary();
    showSiteToast('Đã bỏ chọn mã giảm giá.');
}

document.addEventListener('DOMContentLoaded', async function () {
    renderCheckoutSummary();
    await loadProvincesV2();
    await prefillCheckoutFromAccount();
    ['cusName', 'cusPhone', 'cusEmail', 'streetAddress', 'relName', 'relPhone', 'relStreetAddress'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', () => {
            updateBankTransferNote();
            updatePaymentMethodLockState();
        });
    });
    provinceSelect?.addEventListener('change', updatePaymentMethodLockState);
    wardSelect?.addEventListener('change', updatePaymentMethodLockState);
    relProvinceSelect?.addEventListener('change', updatePaymentMethodLockState);
    relWardSelect?.addEventListener('change', updatePaymentMethodLockState);
    updateBankTransferNote();
    updatePaymentMethodLockState();
});

function submitOrder(skipBankModal = false) {
    hideCheckoutError();
    if (cartItems.length === 0) {
        showCheckoutError('Giỏ hàng đang trống, vui lòng chọn sản phẩm trước khi đặt hàng.');
        return;
    }
    const isRelative = isRelativeDeliveryMode();
    const rawOrderNote = document.getElementById('orderNote').value.trim();
    let customerName = '';
    let phone = '';
    let email = (getCurrentUserEmail() || document.getElementById('cusEmail')?.value || '').trim();
    let fullAddress = '';
    let orderNote = rawOrderNote;

    if (isRelative) {
        customerName = (document.getElementById('relName')?.value || '').trim();
        phone = (document.getElementById('relPhone')?.value || '').trim();
        const rStreet = (document.getElementById('relStreetAddress')?.value || '').trim();

        if (customerName.length < 2) {
            showCheckoutError('Vui lòng nhập họ và tên người thân nhận hàng.');
            return;
        }
        if (!isValidVietnamPhone10(phone)) {
            showCheckoutError('Vui lòng nhập số điện thoại người thân hợp lệ (đủ 10 số).');
            return;
        }
        if (!locState.rel.provinceCode || !locState.rel.wardCode || !rStreet) {
            showCheckoutError('Vui lòng chọn đầy đủ Tỉnh/Thành phố, Phường/Xã và địa chỉ chi tiết của người thân.');
            return;
        }
        fullAddress = `${rStreet}, ${locState.rel.wardName}, ${locState.rel.provinceName}`;
        const giftPrefix = '[Đơn gửi cho người thân]';
        orderNote = rawOrderNote ? `${giftPrefix} ${rawOrderNote}` : giftPrefix;
    } else {
        customerName = document.getElementById('cusName').value.trim();
        phone = document.getElementById('cusPhone').value.trim();
        email = document.getElementById('cusEmail').value.trim();
        const street = document.getElementById('streetAddress').value.trim();

        if (customerName.length < 2) {
            showCheckoutError('Vui lòng nhập họ và tên người nhận.');
            return;
        }
        if (!isValidVietnamPhone10(phone)) {
            showCheckoutError('Vui lòng nhập số điện thoại hợp lệ (10 số, bắt đầu bằng 0).');
            return;
        }
        if (!isValidEmailStrict(email)) {
            showCheckoutError('Vui lòng nhập email hợp lệ.');
            return;
        }
        if (!locState.self.provinceCode || !locState.self.wardCode || !street) {
            showCheckoutError('Vui lòng chọn đầy đủ Tỉnh/Thành phố, Phường/Xã và nhập địa chỉ chi tiết.');
            return;
        }
        fullAddress = `${street}, ${locState.self.wardName}, ${locState.self.provinceName}`;

        // Đồng bộ bổ sung thông tin vào hồ sơ tài khoản nếu tài khoản cũ chưa có sẵn địa chỉ/SĐT
        const users = JSON.parse(localStorage.getItem('usersList')) || [];
        const accEmail = (getCurrentUserEmail() || email).toLowerCase();
        const uIdx = users.findIndex(u => (u.email || '').toLowerCase() === accEmail);
        if (uIdx !== -1 && (!users[uIdx].phone || !users[uIdx].street || !users[uIdx].provinceCode)) {
            users[uIdx].phone = phone;
            users[uIdx].provinceCode = locState.self.provinceCode;
            users[uIdx].provinceName = locState.self.provinceName;
            users[uIdx].wardCode = locState.self.wardCode;
            users[uIdx].wardName = locState.self.wardName;
            users[uIdx].street = street;
            users[uIdx].address = fullAddress;
            localStorage.setItem('usersList', JSON.stringify(users));
        }
    }

    let inventory = initInventoryCommon();
    for (const item of cartItems) {
        const prodIdx = inventory.findIndex(p => p.id === item.id || p.name === item.name);
        if (prodIdx !== -1) {
            const currentStock = parseInt(inventory[prodIdx].stock) || 0;
            if (currentStock < item.qty) {
                showCheckoutError(`Sản phẩm "${inventory[prodIdx].name}" chỉ còn ${currentStock} sản phẩm trong kho.`);
                return;
            }
        }
    }

    const isCod = document.getElementById('cod').checked;
    const transferNote = (document.getElementById('bankTransferContent')?.textContent || 'THANHTOAN').trim();
    const payload = {
        customerName,
        phone,
        email,
        fullAddress,
        orderNote,
        isCod,
        transferNote,
        isGiftForRelative: isRelative
    };

    if (isCod || skipBankModal) {
        finalizeOrderSubmission(payload);
    } else {
        pendingBankOrderPayload = payload;
        openBankQrModal();
    }
}

let pendingBankOrderPayload = null;
let bankPaymentModalInstance = null;

let isSimulatingPayment = false;

function simulateBankTransferReceived() {
    if (isQrExpired) {
        showSiteToast('Mã QR đã hết hạn, vui lòng nhấn Tạo mã QR mới.');
        return;
    }
    if (isSimulatingPayment) return;
    isSimulatingPayment = true;
    stopQrCountdown();
    setQrAutoStatus('paid', 'Đã nhận được thanh toán thành công! Đang tự động hoàn tất đơn hàng...');
    setTimeout(() => {
        isSimulatingPayment = false;
        confirmBankTransferDone();
    }, 950);
}

function confirmBankTransferDone() {
    if (isQrExpired) {
        showSiteToast('Mã QR đã hết hạn, vui lòng nhấn Tạo mã QR mới.');
        return;
    }
    stopQrCountdown();
    if (bankPaymentModalInstance) bankPaymentModalInstance.hide();
    if (typeof unlockBodyScrollIfNoModal === 'function') setTimeout(unlockBodyScrollIfNoModal, 350);
    if (!pendingBankOrderPayload) {
        submitOrder(true);
        return;
    }
    const payload = pendingBankOrderPayload;
    pendingBankOrderPayload = null;
    finalizeOrderSubmission(payload);
}

function finalizeOrderSubmission(payload) {
    const { customerName, phone, email, fullAddress, orderNote, isCod, transferNote } = payload;
    let inventory = initInventoryCommon();
    for (const item of cartItems) {
        const prodIdx = inventory.findIndex(p => p.id === item.id || p.name === item.name);
        if (prodIdx !== -1) {
            const currentStock = parseInt(inventory[prodIdx].stock) || 0;
            if (currentStock < item.qty) {
                showCheckoutError(`Sản phẩm "${inventory[prodIdx].name}" chỉ còn ${currentStock} sản phẩm trong kho.`);
                return;
            }
        }
    }

    let totalQty = 0;
    let productNames = [];
    cartItems.forEach(item => {
        const qty = parseInt(item.qty) || 1;
        totalQty += qty;
        productNames.push(`${item.name} (x${qty})`);
        const prodIdx = inventory.findIndex(p => p.id === item.id || p.name === item.name);
        if (prodIdx !== -1) {
            inventory[prodIdx].stock = (parseInt(inventory[prodIdx].stock) || 0) - qty;
            inventory[prodIdx].sold = (parseInt(inventory[prodIdx].sold) || 0) + qty;
        }
    });
    localStorage.setItem('inventoryProducts', JSON.stringify(inventory));

    const paymentMethod = isCod ? 'Thanh toán khi nhận hàng (COD)' : 'Chuyển khoản ngân hàng';
    const nowStr = new Date().toLocaleString('vi-VN');
    const rawOrderCode = getUniqueTransferContent();
    const appliedRawCode = getAppliedVoucherCode();
    const baseShipAtSubmit = (subTotal > 0 && subTotal < 500000) ? 30000 : 0;
    const verifiedVoucher = appliedRawCode ? evaluateVoucher(appliedRawCode, subTotal, baseShipAtSubmit) : null;
    const validVoucherCode = (verifiedVoucher && verifiedVoucher.valid) ? appliedRawCode : '';
    let orderData = {
        orderCode: rawOrderCode,
        userEmail: getCurrentUserEmail() || email.toLowerCase(),
        customerName: customerName,
        phone: phone,
        email: email,
        address: fullAddress,
        note: orderNote,
        voucherCode: validVoucherCode,
        transferNote: isCod ? '' : rawOrderCode,
        items: cartItems,
        productName: productNames.join(', '),
        qty: totalQty,
        total: currentGrandTotal,
        paymentMethod: paymentMethod,
        paymentStatus: isCod ? 'Chưa thanh toán' : 'Đã thanh toán',
        orderStatus: isCod ? 'Chờ xác nhận' : 'Đang chuẩn bị',
        status: isCod ? 'Chờ xác nhận' : 'Đang chuẩn bị',
        createdAt: nowStr,
        carrier: '',
        trackingCode: '',
        timeline: [
            {
                time: nowStr,
                title: isCod ? 'Đặt hàng thành công' : 'Đã nhận thanh toán VietQR & tự động xác nhận',
                note: isCod
                    ? 'Đơn hàng COD mới tạo, đang chờ cửa hàng xác nhận thủ công.'
                    : `Hệ thống đã tự động ghi nhận chuyển khoản khớp mã ${rawOrderCode} và chuyển đơn sang Đang chuẩn bị.`
            }
        ]
    };

    let orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    orders.push(orderData);
    localStorage.setItem('ordersList', JSON.stringify(orders));

    clearCartItems();
    currentTransferRef = '';
    qrExpiresAt = 0;
    stopQrCountdown();
    stopPayOsPolling();
    payOsModeActive = false;
    activePayOsOrderCode = null;
    activePayOsSignature = '';

    const orderCode = '#' + rawOrderCode;
    document.getElementById('modalOrderCode').textContent = orderCode;
    document.getElementById('modalTrackOrderBtn').href = 'donhang.html?code=' + encodeURIComponent(orderCode);
    document.getElementById('modalCustomerName').textContent = customerName;
    document.getElementById('modalCustomerPhone').textContent = phone;
    document.getElementById('modalOrderAddress').textContent = fullAddress;
    if (orderNote) {
        document.getElementById('modalNoteWrap').style.display = 'block';
        document.getElementById('modalOrderNote').textContent = orderNote;
    } else {
        document.getElementById('modalNoteWrap').style.display = 'none';
    }
    document.getElementById('modalOrderTotal').innerHTML = currentGrandTotal.toLocaleString('vi-VN') + '<u>đ</u>';

    const successModal = new bootstrap.Modal(document.getElementById('orderSuccessModal'));
    successModal.show();
}
