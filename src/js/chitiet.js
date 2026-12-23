const urlParams = new URLSearchParams(window.location.search);
const paramId = urlParams.get('id');
const paramName = urlParams.get('name');
const inventory = initInventoryCommon();
let currentProduct = inventory.find(p => (paramId && p.id === paramId) || (paramName && p.name === paramName)) || inventory[0];

const prodId = currentProduct.id;
const prodName = currentProduct.name;
const prodPrice = parseInt(currentProduct.price) || 0;
const prodOriginalPrice = parseInt(currentProduct.originalPrice) || prodPrice;
const prodDiscount = parseInt(currentProduct.discountPercent) || 0;
const prodImg = currentProduct.img;
const prodStock = parseInt(currentProduct.stock) || 0;
let selectedReviewRating = 5;

const dosageProfile = typeof getProductDosageProfile === 'function'
    ? getProductDosageProfile(currentProduct)
    : { totalUnits: 60, unit: 'viên', boxLabel: 'hộp', defaultDose: 1 };

document.getElementById('prodName').textContent = prodName;
document.getElementById('breadcrumbName').textContent = prodName;
document.getElementById('breadcrumbCat').textContent = currentProduct.category || 'Sản phẩm';
document.getElementById('breadcrumbCat').href = `sanpham.html?cat=${encodeURIComponent(currentProduct.category || '')}`;
document.getElementById('prodBrand').textContent = currentProduct.brand || 'Chính hãng';
document.getElementById('prodId').textContent = prodId;
document.getElementById('prodPrice').innerHTML = prodPrice.toLocaleString('vi-VN') + '<u>đ</u>';
document.getElementById('prodDesc').textContent = currentProduct.description || '';
document.getElementById('mainImg').src = prodImg;
document.getElementById('modalImg').src = prodImg;
document.getElementById('modalName').textContent = prodName;
document.getElementById('stockHint').textContent = prodStock > 0 ? `Còn ${prodStock} sản phẩm trong kho` : 'Hiện đã hết hàng';

if (prodDiscount > 0 && prodOriginalPrice > prodPrice) {
    const badge = document.getElementById('detailDiscountBadge');
    badge.textContent = `-${prodDiscount}%`;
    badge.style.display = 'inline-block';
    const origEl = document.getElementById('prodOriginalPrice');
    origEl.textContent = prodOriginalPrice.toLocaleString('vi-VN') + 'đ';
    origEl.style.display = 'inline';
    const saveBadge = document.getElementById('prodSaveBadge');
    saveBadge.textContent = `Tiết kiệm ${(prodOriginalPrice - prodPrice).toLocaleString('vi-VN')}đ`;
    saveBadge.style.display = 'inline-block';
}

function getBoxDurationInfo() {
    const totalUnits = dosageProfile.totalUnits || 60;
    const defaultDose = dosageProfile.defaultDose || 1;
    const rawDays = Math.max(1, Math.floor(totalUnits / defaultDose));
    const days = dosageProfile.openShelfLifeDays
        ? Math.min(rawDays, dosageProfile.openShelfLifeDays)
        : rawDays;
    const costPerDay = Math.round(prodPrice / Math.max(1, days));
    return { days, costPerDay, boxLabel: dosageProfile.boxLabel || 'hộp', unit: dosageProfile.unit || 'viên', defaultDose };
}



function getDetailQty() {
    return Math.max(1, parseInt(document.getElementById('inputQty')?.value, 10) || 1);
}

function renderDetailVouchers() {
    const voucherBox = document.getElementById('detailVouchersList');
    if (!voucherBox) return;

    const qty = getDetailQty();
    const estTotal = prodPrice * qty;
    const estShip = (estTotal > 0 && estTotal < 500000) ? 30000 : 0;
    const appliedCode = getAppliedVoucherCode();
    const appliedRes = appliedCode ? evaluateVoucher(appliedCode, estTotal, estShip) : null;
    const best = getBestVoucherForAmount(estTotal, estShip);

    const activeRes = (appliedRes && appliedRes.valid) ? appliedRes : best;
    const isUsingActive = Boolean(activeRes && appliedCode === activeRes.voucher.code && appliedRes && appliedRes.valid);

    let topSummaryHtml = '<span class="small fw-bold text-dark">Mã giảm giá</span>';
    let quickActionBtn = '';
    if (activeRes) {
        const afterPrice = Math.max(0, estTotal - activeRes.discount);
        const saveText = activeRes.voucher.type === 'shipping'
            ? `Freeship -${activeRes.shippingDiscount.toLocaleString('vi-VN')}đ`
            : `-${activeRes.discount.toLocaleString('vi-VN')}đ · Còn ${afterPrice.toLocaleString('vi-VN')}đ`;
        topSummaryHtml = `
            <span style="font-size: 12.5px;" class="text-dark">
                <strong class="text-success">${isUsingActive ? 'Đang dùng' : 'Tốt nhất'}: ${activeRes.voucher.code}</strong>
                <span class="text-muted ms-1">${saveText}</span>
            </span>
        `;
        quickActionBtn = `
            <button type="button" class="btn ${isUsingActive ? 'btn-outline-danger' : 'btn-success'} btn-sm fw-semibold py-0 px-2" style="font-size: 11px; line-height: 1.8;" onclick="${isUsingActive ? 'clearDetailVoucher()' : `applyDetailVoucher('${activeRes.voucher.code}')`}">
                ${isUsingActive ? 'Bỏ chọn' : 'Áp dụng'}
            </button>
        `;
    }

    const chipsHtml = VOUCHERS_LIST.slice(0, 4).map(v => {
        const res = evaluateVoucher(v.code, estTotal, estShip);
        const isSelected = appliedCode === v.code && res.valid;
        const valLabel = v.type === 'shipping' ? 'Freeship' : v.shortVal;
        const tip = res.valid ? `${v.desc} (Giảm ${res.totalSavings.toLocaleString('vi-VN')}đ)` : res.message;
        return `
            <button type="button" class="detail-voucher-chip ${isSelected ? 'is-active' : ''} ${!res.valid ? 'is-locked' : ''}" onclick="applyDetailVoucher('${v.code}')" title="${tip}">
                <span class="detail-voucher-chip-code">${v.code}</span>
                <span class="detail-voucher-chip-val">${valLabel}</span>
                ${isSelected ? '<span class="text-success fw-bold">&#10003;</span>' : ''}
            </button>
        `;
    }).join('');

    voucherBox.innerHTML = `
        <div class="detail-voucher-best-row">
            ${topSummaryHtml}
            <div class="d-flex align-items-center gap-2">
                ${quickActionBtn}
                <button type="button" class="btn btn-link btn-sm p-0 text-success text-decoration-none fw-semibold" style="font-size: 11.5px;" onclick="openDetailVoucherModal()">Tất cả &rsaquo;</button>
            </div>
        </div>
        <div class="detail-voucher-chips">${chipsHtml}</div>
    `;
}
renderDetailVouchers();

function openDetailVoucherModal() {
    const qty = getDetailQty();
    const estTotal = prodPrice * qty;
    const estShip = (estTotal > 0 && estTotal < 500000) ? 30000 : 0;
    openVoucherPickerModal(estTotal, estShip, renderDetailVouchers);
}

function applyDetailVoucher(code) {
    const qty = getDetailQty();
    const estTotal = prodPrice * qty;
    const estShip = (estTotal > 0 && estTotal < 500000) ? 30000 : 0;
    saveVoucherToWallet(code);
    const res = evaluateVoucher(code, estTotal, estShip);
    if (res.valid) {
        setAppliedVoucherCode(code);
        showSiteToast(`Đã chọn mã ${code}, giảm ${res.totalSavings.toLocaleString('vi-VN')}đ khi thanh toán.`);
    } else {
        showSiteToast(`Đã lưu mã ${code}. ${res.message}`);
    }
    renderDetailVouchers();
}

function clearDetailVoucher() {
    clearAppliedVoucherCode();
    renderDetailVouchers();
    showSiteToast('Đã bỏ chọn mã giảm giá.');
}



const statusEl = document.getElementById('prodStockStatus');
const btnMinus = document.getElementById('btnMinus');
const btnPlus = document.getElementById('btnPlus');
const inputQty = document.getElementById('inputQty');
const btnAddToCart = document.getElementById('btnAddToCart');
const btnBuyNow = document.getElementById('btnBuyNow');

if (prodStock <= 0) {
    statusEl.textContent = 'Hết hàng';
    statusEl.className = 'text-danger fw-bold';
    inputQty.value = 0;
    btnAddToCart.disabled = true;
    btnBuyNow.disabled = true;
    btnBuyNow.textContent = 'Hết hàng';
} else {
    statusEl.textContent = 'Còn hàng';
    statusEl.className = 'text-success fw-bold';
}

if (typeof isAdminUser === 'function' && isAdminUser()) {
    btnAddToCart.disabled = true;
    btnBuyNow.disabled = true;
    btnMinus.disabled = true;
    btnPlus.disabled = true;
    inputQty.disabled = true;
    const actionRow = btnAddToCart.parentElement;
    if (actionRow && !document.getElementById('adminNoBuyNotice')) {
        const notice = document.createElement('div');
        notice.id = 'adminNoBuyNotice';
        notice.className = 'alert alert-warning py-2 px-3 small mt-3 mb-0 rounded-3 border-0';
        notice.innerHTML = 'Tài khoản quản trị viên chỉ xem thông tin sản phẩm, không thực hiện đặt mua hàng. <a href="quantri.html" class="fw-semibold text-success text-decoration-none">Về trang Quản trị</a>';
        actionRow.insertAdjacentElement('afterend', notice);
    }
}

btnMinus.addEventListener('click', () => {
    let val = parseInt(inputQty.value) || 1;
    if (val > 1) {
        inputQty.value = val - 1;
        renderDetailVouchers();
    }
});

btnPlus.addEventListener('click', () => {
    let val = parseInt(inputQty.value) || 1;
    if (val < prodStock) {
        inputQty.value = val + 1;
        renderDetailVouchers();
    } else {
        showSiteToast(`Kho chỉ còn ${prodStock} sản phẩm.`, true);
    }
});

function updateDetailFavBtn() {
    const btn = document.getElementById('btnDetailFav');
    if (!btn) return;
    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    const isFav = isLoggedIn && getFavorites().includes(prodId);
    btn.className = isFav
        ? 'btn btn-danger btn-sm rounded-pill px-3 text-nowrap'
        : 'btn btn-outline-danger btn-sm rounded-pill px-3 text-nowrap';
    btn.innerHTML = isFav ? '&hearts; Đã yêu thích' : '&hearts; Yêu thích';
}

function handleDetailFavorite() {
    toggleFavoriteCommon(prodId, null, updateDetailFavBtn);
}

function saveToCart() {
    if (localStorage.getItem('isLoggedIn') !== 'true') {
        showLoginRequiredToast('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.');
        return false;
    }
    if (typeof isAdminUser === 'function' && isAdminUser()) {
        showSiteToast('Tài khoản quản trị viên không thể thực hiện mua hàng.', true);
        return false;
    }
    let addQty = parseInt(inputQty.value) || 1;
    if (prodStock <= 0) {
        showSiteToast('Sản phẩm đã hết hàng.', true);
        return false;
    }

    let cartItems = getCartItems();
    let existingIdx = cartItems.findIndex(item => item.id === prodId);
    let existingQty = existingIdx !== -1 ? (parseInt(cartItems[existingIdx].qty) || 0) : 0;

    if (existingQty + addQty > prodStock) {
        showSiteToast(`Tổng số lượng trong giỏ vượt quá tồn kho (chỉ còn ${prodStock} sản phẩm).`, true);
        return false;
    }

    if (existingIdx !== -1) {
        cartItems[existingIdx].qty = existingQty + addQty;
        cartItems[existingIdx].price = prodPrice;
        cartItems[existingIdx].img = prodImg;
        cartItems[existingIdx].name = prodName;
    } else {
        cartItems.push({
            id: prodId,
            name: prodName,
            price: prodPrice,
            qty: addQty,
            img: prodImg
        });
    }

    saveCartItems(cartItems);
    document.getElementById('modalQty').textContent = `Số lượng vừa thêm: ${addQty}`;
    renderCommonAuthHeader();
    return true;
}

btnAddToCart.addEventListener('click', () => {
    if (saveToCart()) {
        const modal = new bootstrap.Modal(document.getElementById('cartModal'));
        modal.show();
    }
});

btnBuyNow.addEventListener('click', () => {
    if (localStorage.getItem('isLoggedIn') !== 'true') {
        window.location.href = getLoginUrlWithRedirect();
        return;
    }
    if (typeof isAdminUser === 'function' && isAdminUser()) {
        showSiteToast('Tài khoản quản trị viên không thể thực hiện mua hàng.', true);
        return;
    }
    if (saveToCart()) {
        window.location.href = 'thanhtoan.html';
    }
});

function selectReviewStar(star) {
    selectedReviewRating = star;
    document.querySelectorAll('#starPicker button').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.star) <= star);
    });
}

function renderReviewFormAccess() {
    const wrapper = document.getElementById('reviewFormWrapper');
    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    const canReview = isLoggedIn && hasCurrentUserPurchasedProduct(prodId, prodName);

    if (!isLoggedIn) {
        wrapper.innerHTML = `
            <h6 class="fw-bold text-dark mb-2">Viết đánh giá của bạn</h6>
            <p class="small text-muted mb-3">Vui lòng đăng nhập và nhận hàng thành công để có thể viết đánh giá.</p>
            <a href="${getLoginUrlWithRedirect()}" class="btn btn-outline-success btn-sm fw-semibold w-100">Đăng nhập ngay</a>
        `;
        return;
    }

    if (!canReview) {
        wrapper.innerHTML = `
            <h6 class="fw-bold text-dark mb-2">Viết đánh giá của bạn</h6>
            <p class="small text-muted mb-0">Chỉ khách hàng đã mua và nhận hàng thành công mới có thể viết đánh giá.</p>
        `;
        return;
    }

    const currentEmail = getCurrentUserEmail();
    const alreadyReviewed = getProductReviews(prodId).some(r => (r.userEmail || '').toLowerCase() === (currentEmail || '').toLowerCase());
    if (alreadyReviewed) {
        wrapper.innerHTML = `
            <h6 class="fw-bold text-dark mb-2">Đánh giá của bạn</h6>
            <p class="small text-success mb-0">Bạn đã gửi đánh giá cho sản phẩm này. Cảm ơn bạn đã chia sẻ trải nghiệm.</p>
        `;
        return;
    }

    wrapper.innerHTML = `
        <h6 class="fw-bold text-dark mb-2">Viết đánh giá của bạn</h6>
        <form id="reviewForm" onsubmit="submitProductReview(event)" novalidate>
            <div class="mb-2">
                <label class="form-label small fw-semibold d-block mb-1">Chọn mức sao:</label>
                <div class="star-picker" id="starPicker">
                    <button type="button" class="active" data-star="1" onclick="selectReviewStar(1)">&#9733;</button>
                    <button type="button" class="active" data-star="2" onclick="selectReviewStar(2)">&#9733;</button>
                    <button type="button" class="active" data-star="3" onclick="selectReviewStar(3)">&#9733;</button>
                    <button type="button" class="active" data-star="4" onclick="selectReviewStar(4)">&#9733;</button>
                    <button type="button" class="active" data-star="5" onclick="selectReviewStar(5)">&#9733;</button>
                </div>
            </div>
            <div class="mb-3">
                <label class="form-label small fw-semibold">Nhận xét chi tiết</label>
                <textarea id="reviewComment" class="form-control form-control-sm" rows="3" placeholder="Chia sẻ trải nghiệm thực tế của bạn về sản phẩm" required></textarea>
            </div>
            <button type="submit" class="btn btn-success btn-sm fw-bold px-4 w-100">Gửi đánh giá</button>
        </form>
    `;
}

function renderReviews() {
    const reviews = getProductReviews(prodId);
    const summary = getProductRatingSummary(prodId);

    if (summary.count === 0) {
        document.getElementById('avgRatingBig').textContent = '0.0';
        document.getElementById('avgStarsBig').innerHTML = renderStarsHtml(0);
        document.getElementById('totalReviewsText').textContent = 'Chưa có đánh giá nào';
        document.getElementById('detailRatingSummary').innerHTML = `<span class="text-muted">Chưa có đánh giá</span>`;
        document.getElementById('reviewsListContainer').innerHTML = `
            <div class="p-4 rounded-3 border bg-light text-center text-muted small">
                Chưa có đánh giá nào cho sản phẩm này. Hãy là người đầu tiên mua và chia sẻ cảm nhận.
            </div>
        `;
        return;
    }

    document.getElementById('avgRatingBig').textContent = summary.avg.toFixed(1);
    document.getElementById('avgStarsBig').innerHTML = renderStarsHtml(summary.avg);
    document.getElementById('totalReviewsText').textContent = `Dựa trên ${summary.count} lượt đánh giá đã xác thực mua hàng`;
    document.getElementById('detailRatingSummary').innerHTML = `${renderStarsHtml(summary.avg)} <strong class="text-dark">${summary.avg}/5</strong> (${summary.count} đánh giá)`;

    const container = document.getElementById('reviewsListContainer');
    container.innerHTML = reviews.slice().reverse().map(r => `
        <div class="p-3 rounded-3 border bg-light">
            <div class="d-flex justify-content-between align-items-center mb-1">
                <div>
                    <strong class="small text-dark">${r.author}</strong>
                    <span class="badge bg-success-subtle text-success ms-1" style="font-size: 10px;">Đã mua hàng</span>
                </div>
                <span class="text-muted" style="font-size: 11px;">${r.date}</span>
            </div>
            <div class="mb-1">${renderStarsHtml(r.rating)}</div>
            <p class="small text-secondary mb-0">${r.comment}</p>
            ${r.shopReply ? `
                <div class="mt-2 p-2 px-3 rounded-3 bg-white border-start border-3 border-success small">
                    <div class="fw-bold text-success mb-1" style="font-size: 12px;">Phản hồi từ An Tâm Mart ${r.shopReplyAt ? `<span class="fw-normal text-muted ms-1">· ${r.shopReplyAt}</span>` : ''}</div>
                    <div class="text-dark">${r.shopReply}</div>
                </div>
            ` : ''}
        </div>
    `).join('');
}

function submitProductReview(e) {
    e.preventDefault();
    if (!hasCurrentUserPurchasedProduct(prodId, prodName)) {
        showSiteToast('Chỉ khách hàng đã mua và nhận hàng thành công mới có thể viết đánh giá.', true);
        return;
    }
    const currentEmail = (getCurrentUserEmail() || '').toLowerCase();
    const currentList = getProductReviews(prodId);
    if (currentList.some(r => (r.userEmail || '').toLowerCase() === currentEmail)) {
        showSiteToast('Bạn đã đánh giá sản phẩm này rồi.', true);
        renderReviewFormAccess();
        return;
    }
    const comment = document.getElementById('reviewComment').value.trim();
    if (comment.length < 5) {
        showSiteToast('Vui lòng nhập nhận xét tối thiểu 5 ký tự.', true);
        return;
    }
    const allReviews = JSON.parse(localStorage.getItem('productReviews')) || {};
    currentList.push({
        author: localStorage.getItem('username') || 'Khách hàng',
        userEmail: currentEmail,
        rating: selectedReviewRating,
        date: new Date().toLocaleDateString('vi-VN'),
        comment: comment
    });
    allReviews[prodId] = currentList;
    localStorage.setItem('productReviews', JSON.stringify(allReviews));

    selectReviewStar(5);
    renderReviewFormAccess();
    renderReviews();
    showSiteToast('Cảm ơn bạn đã gửi đánh giá sản phẩm.');
}

function renderRelatedProducts() {
    const grid = document.getElementById('relatedProductsGrid');
    if (!grid) return;
    const sameCat = inventory.filter(p => p.id !== prodId && p.category === currentProduct.category);
    const others = inventory.filter(p => p.id !== prodId && p.category !== currentProduct.category);
    const related = [...sameCat, ...others].slice(0, 4);
    grid.innerHTML = related.map(item => renderProductCardHtml(item, { colClass: 'col-6 col-md-3', onFavCb: 'renderRelatedProducts' })).join('');
}

function splitOutsideParens(str, delimiter) {
    const result = [];
    let buf = '';
    let depth = 0;
    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (ch === '(') depth++;
        else if (ch === ')' && depth > 0) depth--;
        if (ch === delimiter && depth === 0) {
            const prev = str[i - 1] || '';
            const next = str[i + 1] || '';
            if (delimiter === ',' && /[0-9]/.test(prev) && /[0-9]/.test(next)) {
                buf += ch;
                continue;
            }
            result.push(buf.trim());
            buf = '';
        } else {
            buf += ch;
        }
    }
    if (buf.trim()) result.push(buf.trim());
    return result.map(s => s.replace(/\.$/, '').trim()).filter(Boolean);
}

function inferDosageForm(product) {
    const pkg = String(product.packaging || '').toLowerCase();
    const name = String(product.name || '').toLowerCase();
    if (pkg.includes('sủi') || name.includes('sủi')) return 'Viên sủi';
    if (pkg.includes('kẹo dẻo') || name.includes('kẹo dẻo') || name.includes('gummies')) return 'Viên nhai kẹo dẻo';
    if (pkg.includes('ống') || name.includes('nước uống')) return 'Dung dịch uống';
    if (pkg.includes('nhỏ giọt') || name.includes('nhỏ giọt') || name.includes('drops')) return 'Dung dịch nhỏ giọt';
    if (name.includes('siro') || pkg.includes('ml')) return 'Siro / Dung dịch uống';
    if (pkg.includes('gói') && (name.includes('cốm') || name.includes('bột') || name.includes('men'))) return 'Cốm / Bột pha uống';
    if (pkg.includes('gói')) return 'Viên uống đóng gói';
    if (pkg.includes('hũ') || pkg.includes('túi') || name.includes('bột') || name.includes('sữa')) return 'Bột pha uống';
    if (pkg.includes('nang mềm')) return 'Viên nang mềm';
    if (pkg.includes('nang cứng') || pkg.includes('viên nang')) return 'Viên nang';
    if (pkg.includes('viên nén')) return 'Viên nén';
    return 'Viên uống';
}

function parseIngredientRow(item) {
    const clean = item.replace(/\.$/, '').trim();
    const m = clean.match(/^(.+?)\s+(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:mg|mcg|g|kg|ml|mcl|IU|FU|CFU|tỷ\s*CFU|triệu|kcal|%|x\s*10\^\d+\s*CFU)(?:\s*\([^)]*\))?)$/i);
    if (m) {
        return { name: m[1].replace(/[:–-]+$/, '').trim(), amount: m[2].trim() };
    }
    const mParen = clean.match(/^(.+?)\s*\((\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|IU|ml|FU|CFU|kcal|%))\)$/i);
    if (mParen) {
        return { name: mParen[1].trim(), amount: mParen[2].trim() };
    }
    return { name: clean, amount: '' };
}

function renderIngredientsHtml(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return '<p class="mb-0 text-muted">Xem chi tiết trên bao bì sản phẩm.</p>';

    let mainText = text;
    let excipientText = '';
    const excMatch = text.match(/\b(Phụ liệu|Thành phần khác)\s*:\s*([\s\S]+)$/i);
    if (excMatch) {
        mainText = text.slice(0, excMatch.index).trim().replace(/\.$/, '');
        excipientText = `${excMatch[1]}: ${excMatch[2].trim()}`;
    }

    const colonIdx = mainText.indexOf(':');
    let heading = '';
    let body = mainText;
    if (colonIdx > 0 && colonIdx < 70) {
        heading = mainText.slice(0, colonIdx).trim();
        body = mainText.slice(colonIdx + 1).trim();
    }

    const parts = body.includes(';') ? splitOutsideParens(body, ';') : splitOutsideParens(body, ',');
    if (parts.length <= 1) {
        return `
            <p class="mb-0 text-dark" style="font-size: 0.92rem; line-height: 1.75;">${mainText}</p>
            ${excipientText ? `<p class="text-muted mt-2 mb-0" style="font-size: 0.84rem; line-height: 1.6;">${excipientText}</p>` : ''}
        `;
    }

    const parsed = parts.map(parseIngredientRow);
    const withAmountCount = parsed.filter(r => r.amount).length;

    if (withAmountCount >= Math.ceil(parsed.length * 0.5)) {
        return `
            ${heading ? `<div class="text-muted mb-2" style="font-size: 0.85rem;">${heading}:</div>` : ''}
            <div class="table-responsive">
                <table class="table table-bordered spec-ing-table">
                    <thead>
                        <tr>
                            <th>Thành phần</th>
                            <th>Hàm lượng</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${parsed.map(r => `
                            <tr>
                                <td>${r.name}</td>
                                <td class="ing-amount">${r.amount || 'Vừa đủ'}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
            ${excipientText ? `<p class="text-muted mt-2 mb-0" style="font-size: 0.84rem; line-height: 1.6;">${excipientText}</p>` : ''}
        `;
    }

    return `
        ${heading ? `<div class="text-muted mb-2" style="font-size: 0.85rem;">${heading}:</div>` : ''}
        <ul class="spec-clean-list">
            ${parts.map(item => `<li>${item}</li>`).join('')}
        </ul>
        ${excipientText ? `<p class="text-muted mt-2 mb-0" style="font-size: 0.84rem; line-height: 1.6;">${excipientText}</p>` : ''}
    `;
}

function getStorageInstructions(product) {
    if (product.storageGuide && product.storageGuide.trim()) {
        return product.storageGuide.trim().split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    }
    const id = product.id || '';
    const pkg = String(product.packaging || '').toLowerCase();
    const name = String(product.name || '').toLowerCase();

    if (id === 'SP76') {
        return [
            'Trước khi mở nắp: bảo quản nơi khô ráo, thoáng mát dưới 25°C, tránh ánh nắng trực tiếp.',
            'Sau khi mở nắp: bảo quản trong ngăn mát tủ lạnh và sử dụng trong vòng 40 ngày.',
            'Đậy kín nắp ngay sau khi dùng, để xa tầm tay trẻ em.'
        ];
    }
    if (id === 'SP51') {
        return [
            'Trước khi mở nắp: bảo quản nơi khô ráo, nhiệt độ dưới 25°C, tránh ánh sáng trực tiếp.',
            'Sau khi mở nắp: đậy kín, bảo quản trong ngăn mát tủ lạnh (2–8°C) và dùng trong vòng 3 tháng.',
            'Không đông đá sản phẩm và để xa tầm tay trẻ em.'
        ];
    }
    if (id === 'SP15') {
        return [
            'Bảo quản ở nhiệt độ phòng không quá 25°C, nơi khô ráo, tránh ánh sáng trực tiếp và không đông đá.',
            'Đóng chặt nắp lọ sau mỗi lần nhỏ giọt, giữ lọ khô ráo (tránh để nước rơi vào đầu nhỏ giọt).',
            'Sử dụng trong vòng 3 tháng kể từ ngày mở nắp.'
        ];
    }
    if (pkg.includes('sủi') || name.includes('sủi')) {
        return [
            'Bảo quản nơi khô ráo, thoáng mát dưới 25°C, tránh ánh nắng trực tiếp.',
            'Đậy thật chặt nắp tuýp chống ẩm ngay sau mỗi lần lấy viên để viên sủi không bị hút ẩm, mềm hoặc giảm độ sủi.',
            'Để xa tầm tay trẻ em.'
        ];
    }
    if (pkg.includes('kẹo dẻo') || name.includes('kẹo dẻo') || name.includes('gummies')) {
        return [
            'Bảo quản nơi khô ráo, thoáng mát dưới 25°C, tránh ánh nắng trực tiếp và nơi có nguồn nhiệt cao để kẹo không bị chảy dính.',
            'Đậy chặt nắp lọ sau mỗi lần sử dụng và để xa tầm tay trẻ em.'
        ];
    }
    if (pkg.includes('ống') || name.includes('nước uống')) {
        return [
            'Bảo quản nơi khô ráo, thoáng mát dưới 25°C, tránh ánh nắng trực tiếp.',
            'Có thể để ngăn mát tủ lạnh trước khi uống cho ngon hơn; lắc nhẹ và dùng hết ngay sau khi mở nắp.',
            'Không dùng nếu ống/chai có dấu hiệu rò rỉ hoặc biến đổi mùi vị.'
        ];
    }
    if (name.includes('siro') || name.includes('nhỏ giọt') || name.includes('drops') || pkg.includes('ml')) {
        return [
            'Bảo quản nơi khô ráo, thoáng mát dưới 25°C, tránh ánh nắng trực tiếp.',
            'Vặn chặt nắp sau mỗi lần sử dụng, vệ sinh sạch đầu nhỏ giọt/dụng cụ đong và để xa tầm tay trẻ em.'
        ];
    }
    if (pkg.includes('gói') && (name.includes('men') || name.includes('cốm') || name.includes('lợi khuẩn'))) {
        return [
            'Bảo quản nơi khô ráo, thoáng mát dưới 25–30°C, tránh nơi ẩm ướt và nhiệt độ cao để đảm bảo hoạt tính lợi khuẩn.',
            'Sử dụng ngay sau khi xé gói; không pha với nước nóng trên 40°C.',
            'Để xa tầm tay trẻ em.'
        ];
    }
    if (pkg.includes('hũ') || pkg.includes('túi') || name.includes('whey') || name.includes('bột') || name.includes('sữa')) {
        return [
            'Bảo quản nơi khô ráo, thoáng mát dưới 30°C, tránh ánh nắng trực tiếp và nơi có độ ẩm cao.',
            'Vặn kín nắp hũ hoặc vuốt chặt khóa zip ngay sau khi múc, giữ nguyên gói hút ẩm bên trong và dùng muỗng khô sạch để tránh vón cục.',
            'Để xa tầm tay trẻ em.'
        ];
    }
    if (pkg.includes('nang mềm')) {
        return [
            'Bảo quản nơi khô ráo, thoáng mát dưới 25–30°C, tránh ánh nắng trực tiếp để vỏ nang mềm không bị dính hoặc biến dạng.',
            'Đậy kín nắp lọ (hoặc giữ nguyên trong vỉ chưa bóc) sau mỗi lần dùng và để xa tầm tay trẻ em.'
        ];
    }
    return [
        'Bảo quản nơi khô ráo, thoáng mát, nhiệt độ dưới 30°C, tránh ánh nắng trực tiếp và nơi có độ ẩm cao.',
        'Đậy kín nắp ngay sau khi sử dụng (hoặc chỉ bóc viên khỏi vỉ ngay trước khi uống).',
        'Để xa tầm tay trẻ em.'
    ];
}

function renderFullManufacturerSpecs() {
    const box = document.getElementById('prodFullSpecs');
    if (!box) return;

    const metaRows = [
        { label: 'Thương hiệu', value: currentProduct.brand || 'Chính hãng' },
        { label: 'Xuất xứ', value: currentProduct.origin || 'Chính hãng' },
        { label: 'Quy cách đóng gói', value: currentProduct.packaging || 'Hộp tiêu chuẩn' },
        { label: 'Dạng bào chế', value: inferDosageForm(currentProduct) },
        { label: 'Danh mục', value: currentProduct.category || 'Thực phẩm bảo vệ sức khỏe' }
    ];

    box.innerHTML = `
        <div class="spec-section-block">
            <div class="spec-section-title">Thông số sản phẩm</div>
            <div class="table-responsive">
                <table class="table table-bordered spec-kv-table">
                    <tbody>
                        ${metaRows.map(r => `
                            <tr>
                                <th>${r.label}</th>
                                <td>${r.value}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>

        <div class="spec-section-block">
            <div class="spec-section-title">Thành phần</div>
            ${renderIngredientsHtml(currentProduct.ingredients)}
        </div>

        <div class="spec-section-block">
            <div class="spec-section-title">Công dụng</div>
            <p class="text-dark mb-0" style="font-size: 0.92rem; line-height: 1.75;">${currentProduct.uses || 'Bổ sung dưỡng chất cần thiết hỗ trợ sức khỏe.'}</p>
        </div>

        <div class="spec-section-block">
            <div class="spec-section-title">Cách dùng &amp; liều dùng</div>
            <p class="text-dark mb-0" style="font-size: 0.92rem; line-height: 1.75;">${currentProduct.usage || 'Sử dụng theo hướng dẫn in trên bao bì sản phẩm.'}</p>
            ${dosageProfile.courseNote ? `<div class="spec-note-callout mt-3"><strong>Lưu ý liệu trình:</strong> ${dosageProfile.courseNote}</div>` : ''}
        </div>

        <div class="spec-section-block">
            <div class="spec-section-title">Đối tượng sử dụng &amp; lưu ý</div>
            <p class="text-dark mb-3" style="font-size: 0.92rem; line-height: 1.75;">${currentProduct.targetUsers || 'Người trưởng thành có nhu cầu bổ sung dưỡng chất.'}</p>
            <div class="spec-note-callout">
                <strong>Khuyến cáo từ nhà sản xuất:</strong> Thực phẩm bảo vệ sức khỏe không phải là thuốc và không có tác dụng thay thế thuốc chữa bệnh. Không dùng cho người mẫn cảm với bất kỳ thành phần nào của sản phẩm và không dùng vượt quá liều khuyến cáo hàng ngày.
            </div>
        </div>
    `;

    const storageBox = document.getElementById('tabStorageContent');
    if (storageBox) {
        const storageItems = getStorageInstructions(currentProduct);
        storageBox.innerHTML = `
            <div class="spec-section-block">
                <div class="spec-section-title">Cách bảo quản</div>
                <ul class="spec-clean-list">
                    ${storageItems.map(line => `<li>${line}</li>`).join('')}
                </ul>
            </div>
            <div class="spec-section-block">
                <div class="spec-section-title">Kiểm tra trước khi sử dụng</div>
                <ul class="spec-clean-list">
                    <li>Kiểm tra kỹ hạn sử dụng (EXP) và số lô sản xuất in trên vỏ hộp hoặc đáy lọ trước khi dùng.</li>
                    <li>Không sử dụng nếu tem niêm phong nắp bị rách, hộp hở hoặc sản phẩm có dấu hiệu ẩm mốc, đổi màu, mùi lạ.</li>
                </ul>
            </div>
        `;
    }

    const policyBox = document.getElementById('tabPolicyContent');
    if (policyBox) {
        policyBox.innerHTML = `
            <div class="spec-policy-grid">
                <div>
                    <div class="spec-section-title">Giao hàng toàn quốc</div>
                    <ul class="spec-clean-list">
                        <li>Giao qua Giao Hàng Nhanh (GHN), Giao Hàng Tiết Kiệm (GHTK) và Viettel Post.</li>
                        <li><strong>Thời gian:</strong> Nội thành 1–2 ngày làm việc; các tỉnh thành khác 2–4 ngày làm việc.</li>
                        <li><strong>Phí vận chuyển:</strong> Miễn phí cho đơn từ 500.000đ; đơn dưới 500.000đ đồng giá 30.000đ (có thể dùng mã <strong>FREESHIP30</strong> cho đơn từ 250.000đ).</li>
                        <li>Được kiểm tra ngoại quan hộp, tem niêm phong, số lượng và hạn sử dụng trước khi thanh toán.</li>
                    </ul>
                </div>
                <div>
                    <div class="spec-section-title">Đổi trả &amp; hoàn tiền trong 7 ngày</div>
                    <ul class="spec-clean-list mb-3">
                        <li>Hỗ trợ đổi mới hoặc hoàn tiền trong vòng <strong>7 ngày</strong> kể từ ngày nhận hàng nếu sản phẩm giao sai, thiếu, móp vỡ hoặc lỗi nhà sản xuất.</li>
                        <li>Sản phẩm còn nguyên hộp, tem niêm phong và chưa mở nắp (trừ trường hợp phát hiện lỗi chất lượng khi mở lần đầu).</li>
                        <li><strong>Chi phí:</strong> Miễn phí gửi trả nếu lỗi do cửa hàng hoặc nhà sản xuất. Hoàn tiền chuyển khoản trong 1–3 ngày làm việc sau khi nhận lại hàng.</li>
                        <li>Liên hệ hotline <strong>0914 636 372</strong> kèm mã đơn và ảnh/video mở hộp để được xử lý trong 24 giờ.</li>
                    </ul>
                    <div class="small">Xem đầy đủ tại <a href="chinhsach-vanchuyen.html" class="text-success fw-semibold">Chính sách vận chuyển</a> và <a href="chinhsach-doitra.html" class="text-success fw-semibold">Chính sách đổi trả</a>.</div>
                </div>
            </div>
        `;
    }
}

document.addEventListener('DOMContentLoaded', function() {
    trackRecentlyViewed(prodId);
    renderFullManufacturerSpecs();
    updateDetailFavBtn();
    renderReviewFormAccess();
    renderReviews();
    renderRelatedProducts();
});
