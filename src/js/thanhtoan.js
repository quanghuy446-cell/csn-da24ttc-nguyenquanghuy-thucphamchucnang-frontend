if (localStorage.getItem('isLoggedIn') !== 'true') {
    window.location.href = 'dangnhap.html';
}

const API_V2_BASE = 'https://provinces.open-api.vn/api/v2';
const provinceSelect = document.getElementById('provinceSelect');
const wardSelect = document.getElementById('wardSelect');
const apiErrorText = document.getElementById('apiErrorText');
const checkoutAlert = document.getElementById('checkoutAlert');
let selectedAddressIdx = -1;
let currentGrandTotal = 0;

function getAddressStorageKey() {
    const key = getUserStorageKey('savedAddresses');
    return key || 'savedAddresses_guest';
}

function getSavedAddressesForAccount() {
    return JSON.parse(localStorage.getItem(getAddressStorageKey())) || [];
}

function saveAddressesForAccount(list) {
    localStorage.setItem(getAddressStorageKey(), JSON.stringify(list));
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
    setQrAutoStatus('waiting', 'Đang tạo mã thanh toán payOS (MB Bank)...');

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
            setQrAutoStatus('waiting', 'Đã kết nối payOS (MB Bank)... Chuyển khoản xong hệ thống tự động xác nhận ngay.');
            startPayOsPolling(d.orderCode);
            return;
        }
        setQrAutoStatus('waiting', `payOS báo: ${json?.desc || 'Không tạo được mã'} · Vui lòng kiểm tra lại cấu hình.`);
    } catch (err) {
        setQrAutoStatus('waiting', 'Không thể kết nối cầu nối payOS. Vui lòng thử lại hoặc dùng nút Demo.');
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
    showSiteToast(`Đã sao chép nội dung CK: ${txt}`);
}

function isShippingInfoComplete() {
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
    const isBank = bankRadio && bankRadio.checked;

    if (isBank && fromBankClick && !isShippingInfoComplete()) {
        if (codRadio) codRadio.checked = true;
        showCheckoutError('Vui lòng điền đầy đủ thông tin giao hàng trước khi chọn chuyển khoản ngân hàng.');
        const hint = document.getElementById('bankSelectedHint');
        if (hint) hint.style.setProperty('display', 'none', 'important');
        const btn = document.getElementById('btnSubmitOrder');
        if (btn) btn.textContent = 'ĐẶT HÀNG NGAY';
        return;
    }

    hideCheckoutError();
    updateBankTransferNote();
    const hint = document.getElementById('bankSelectedHint');
    if (hint) {
        hint.style.setProperty('display', isBank ? 'flex' : 'none', 'important');
    }
    const btn = document.getElementById('btnSubmitOrder');
    if (btn) btn.textContent = isBank ? 'TIẾP TỤC QUÉT QR THANH TOÁN' : 'ĐẶT HÀNG NGAY';

    if (isBank && fromBankClick) {
        submitOrder();
    }
}

function toggleAddressLabel() {
    document.getElementById('addressLabelWrapper').style.display = document.getElementById('saveAddressCheck').checked ? 'block' : 'none';
}

async function loadProvincesV2() {
    try {
        apiErrorText.style.display = 'none';
        const res = await fetch(`${API_V2_BASE}/p/`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const provinces = await res.json();

        provinceSelect.innerHTML = '<option value="">-- Chọn Tỉnh / Thành phố --</option>';
        provinces.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.code;
            opt.textContent = p.name;
            provinceSelect.appendChild(opt);
        });
    } catch (err) {
        apiErrorText.textContent = 'Không thể tải danh sách Tỉnh/Thành phố, vui lòng kiểm tra kết nối mạng.';
        apiErrorText.style.display = 'block';
    }
}

async function loadWardsByProvince(provinceCode, preselectWardCode) {
    wardSelect.innerHTML = '<option value="">-- Chọn Phường / Xã --</option>';
    wardSelect.disabled = true;
    apiErrorText.style.display = 'none';
    if (!provinceCode) return;

    try {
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

        wards.forEach(w => {
            const opt = document.createElement('option');
            opt.value = w.code;
            opt.textContent = w.name;
            wardSelect.appendChild(opt);
        });
        wardSelect.disabled = false;
        if (preselectWardCode) {
            wardSelect.value = preselectWardCode;
        }
    } catch (err) {
        apiErrorText.textContent = 'Không thể tải danh sách Phường/Xã, vui lòng thử lại.';
        apiErrorText.style.display = 'block';
    }
}

provinceSelect.addEventListener('change', function () {
    loadWardsByProvince(this.value, '');
});

function renderSavedAddresses() {
    const saved = getSavedAddressesForAccount();
    const wrapper = document.getElementById('savedAddressWrapper');
    const listEl = document.getElementById('savedAddressList');

    if (saved.length === 0) {
        wrapper.style.display = 'none';
        return;
    }
    wrapper.style.display = 'block';
    listEl.innerHTML = '';

    saved.forEach((addr, idx) => {
        const isActive = idx === selectedAddressIdx;
        listEl.innerHTML += `
            <div class="border rounded p-2 px-3 d-flex justify-content-between align-items-center ${isActive ? 'border-success bg-light' : ''}" style="cursor: pointer;" onclick="applySavedAddress(${idx})">
                <div class="small">
                    <span class="badge bg-success me-1">${addr.label || 'Địa chỉ ' + (idx + 1)}</span>
                    <strong>${addr.name}</strong> • ${addr.phone}
                    <div class="text-muted mt-1">${addr.street}, ${addr.wardName}, ${addr.provinceName}</div>
                </div>
                <button type="button" class="btn btn-sm btn-outline-danger ms-2" onclick="deleteSavedAddress(${idx}, event)" title="Xóa địa chỉ">&times;</button>
            </div>
        `;
    });
}

async function applySavedAddress(idx) {
    const saved = getSavedAddressesForAccount();
    const addr = saved[idx];
    if (!addr) return;

    selectedAddressIdx = idx;
    document.getElementById('cusName').value = addr.name || '';
    document.getElementById('cusPhone').value = addr.phone || '';
    document.getElementById('cusEmail').value = addr.email || '';
    document.getElementById('streetAddress').value = addr.street || '';
    document.getElementById('saveAddressCheck').checked = false;
    toggleAddressLabel();

    if (addr.provinceCode) {
        provinceSelect.value = addr.provinceCode;
        await loadWardsByProvince(addr.provinceCode, addr.wardCode);
    }
    renderSavedAddresses();
    updatePaymentMethodLockState();
}

function deleteSavedAddress(idx, event) {
    if (event) event.stopPropagation();
    const saved = getSavedAddressesForAccount();
    saved.splice(idx, 1);
    saveAddressesForAccount(saved);
    if (selectedAddressIdx === idx) selectedAddressIdx = -1;
    renderSavedAddresses();
}

function clearAddressForm() {
    selectedAddressIdx = -1;
    document.getElementById('cusName').value = '';
    document.getElementById('cusPhone').value = '';
    document.getElementById('cusEmail').value = getCurrentUserEmail() || '';
    document.getElementById('streetAddress').value = '';
    provinceSelect.value = '';
    wardSelect.innerHTML = '<option value="">-- Chọn Phường / Xã --</option>';
    wardSelect.disabled = true;
    document.getElementById('saveAddressCheck').checked = true;
    document.getElementById('addressLabel').value = '';
    toggleAddressLabel();
    renderSavedAddresses();
    updatePaymentMethodLockState();
}

let cartItems = [];
const summaryList = document.getElementById('summaryItemsList');
const btnSubmitOrder = document.getElementById('btnSubmitOrder');
let subTotal = 0;

function renderCheckoutSummary() {
    cartItems = getCartItems();
    subTotal = 0;
    summaryList.innerHTML = '';
    const totalCountQty = cartItems.reduce((s, it) => s + (parseInt(it.qty) || 1), 0);
    const countBadge = document.getElementById('summaryItemCount');
    if (countBadge) countBadge.textContent = `${cartItems.length} loại (${totalCountQty} hộp)`;
    if (cartItems.length === 0) {
        summaryList.innerHTML = `<p class="text-muted small">Chưa có sản phẩm nào trong giỏ hàng. <a href="sanpham.html" class="fw-semibold text-success">Chọn mua ngay</a></p>`;
        btnSubmitOrder.disabled = true;
    } else {
        btnSubmitOrder.disabled = false;
        cartItems.forEach(item => {
            const qty = parseInt(item.qty) || 1;
            const price = parseInt(item.price) || 0;
            const lineTotal = qty * price;
            subTotal += lineTotal;

            summaryList.innerHTML += `
                <div class="d-flex align-items-center mb-2 pb-2 border-bottom">
                    <img src="${item.img}" class="rounded border me-2 bg-white flex-shrink-0" alt="${item.name}" style="width: 46px; height: 46px; object-fit: contain;">
                    <div class="flex-grow-1 min-w-0 me-2">
                        <div class="small fw-semibold text-dark" style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.3;" title="${item.name}">${item.name}</div>
                        <div class="text-muted" style="font-size: 11px;">SL: ${qty}</div>
                    </div>
                    <span class="fw-bold text-danger small text-nowrap">${lineTotal.toLocaleString('vi-VN')}<u>đ</u></span>
                </div>
            `;
        });
    }

    const baseShippingFee = (subTotal > 0 && subTotal < 500000) ? 30000 : 0;
    const code = getAppliedVoucherCode();
    const discRow = document.getElementById('checkoutDiscountRow');
    let discount = 0;
    let shippingDiscount = 0;

    if (code) {
        const res = evaluateVoucher(code, subTotal, baseShippingFee);
        if (res.valid) {
            discount = res.discount;
            shippingDiscount = res.shippingDiscount;
        }
    }

    const voucherBoxEl = document.getElementById('checkoutVoucherBox');
    if (voucherBoxEl) {
        voucherBoxEl.innerHTML = renderVoucherSelectorBarHtml(
            subTotal,
            baseShippingFee,
            `openCheckoutVoucherPicker(${subTotal}, ${baseShippingFee})`,
            `clearCheckoutVoucher()`
        );
    }

    if (discount > 0) {
        discRow.style.display = 'flex';
        document.getElementById('checkoutDiscountText').textContent = `-${discount.toLocaleString('vi-VN')}đ`;
    } else {
        discRow.style.display = 'none';
    }

    const afterDiscount = Math.max(0, subTotal - discount);
    const rawShipping = (afterDiscount > 0 && afterDiscount < 500000) ? 30000 : 0;
    const shippingFee = Math.max(0, rawShipping - shippingDiscount);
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
    renderSavedAddresses();
    const saved = getSavedAddressesForAccount();
    if (saved.length > 0) {
        await applySavedAddress(0);
    } else {
        const loggedEmail = getCurrentUserEmail();
        if (loggedEmail) document.getElementById('cusEmail').value = loggedEmail;
    }
    ['cusName', 'cusPhone', 'cusEmail', 'streetAddress'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', () => {
            updateBankTransferNote();
            updatePaymentMethodLockState();
        });
    });
    provinceSelect?.addEventListener('change', updatePaymentMethodLockState);
    wardSelect?.addEventListener('change', updatePaymentMethodLockState);
    updateBankTransferNote();
    updatePaymentMethodLockState();
});

function submitOrder(skipBankModal = false) {
    hideCheckoutError();
    if (cartItems.length === 0) {
        showCheckoutError('Giỏ hàng đang trống, vui lòng chọn sản phẩm trước khi đặt hàng.');
        return;
    }
    const customerName = document.getElementById('cusName').value.trim();
    const phone = document.getElementById('cusPhone').value.trim();
    const email = document.getElementById('cusEmail').value.trim();
    const provinceOpt = provinceSelect.options[provinceSelect.selectedIndex];
    const wardOpt = wardSelect.options[wardSelect.selectedIndex];
    const street = document.getElementById('streetAddress').value.trim();
    const orderNote = document.getElementById('orderNote').value.trim();

    if (customerName.length < 2) {
        showCheckoutError('Vui lòng nhập họ và tên người nhận.');
        return;
    }
    if (!isValidVietnamPhone10(phone)) {
        showCheckoutError('Vui lòng nhập đủ 10 số.');
        return;
    }
    if (!isValidEmailStrict(email)) {
        showCheckoutError('Vui lòng nhập email hợp lệ.');
        return;
    }
    if (!provinceSelect.value || !wardSelect.value || !street) {
        showCheckoutError('Vui lòng chọn đầy đủ Tỉnh/Thành phố, Phường/Xã và nhập địa chỉ chi tiết.');
        return;
    }

    if (document.getElementById('saveAddressCheck').checked) {
        const saved = getSavedAddressesForAccount();
        const label = document.getElementById('addressLabel').value.trim() || `Địa chỉ ${saved.length + 1}`;
        const newAddr = {
            label,
            name: customerName,
            phone,
            email,
            provinceCode: provinceSelect.value,
            provinceName: provinceOpt.textContent,
            wardCode: wardSelect.value,
            wardName: wardOpt.textContent,
            street
        };
        const duplicate = saved.some(a => a.phone === phone && a.street === street && a.wardCode === wardSelect.value);
        if (!duplicate) {
            saved.unshift(newAddr);
            saveAddressesForAccount(saved);
        }
    }

    const fullAddress = `${street}, ${wardOpt.textContent}, ${provinceOpt.textContent}`;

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
        transferNote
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
    let orderData = {
        orderCode: rawOrderCode,
        userEmail: getCurrentUserEmail() || email.toLowerCase(),
        customerName: customerName,
        phone: phone,
        email: email,
        address: fullAddress,
        note: orderNote,
        voucherCode: getAppliedVoucherCode(),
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
