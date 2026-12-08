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

function renderDetailVouchers() {
    const voucherBox = document.getElementById('detailVouchersList');
    if (!voucherBox) return;
    const pillsHtml = VOUCHERS_LIST.slice(0, 4).map(v => {
        const isSaved = isVoucherSaved(v.code);
        const themeCls = v.theme === 'shipping' ? 'theme-shipping' : (v.theme === 'gold' ? 'theme-gold' : '');
        const label = v.type === 'shipping' ? 'Freeship' : `Giảm ${v.shortVal.replace('-', '')}`;
        return `
            <button type="button" class="detail-voucher-pill ${themeCls} ${isSaved ? 'is-saved' : ''}" onclick="copyVoucherCode('${v.code}')" title="${v.desc}">
                <span>${label}</span>
                ${isSaved ? '<span>&#10003;</span>' : ''}
            </button>
        `;
    }).join('');
    voucherBox.innerHTML = `${pillsHtml}<button type="button" class="btn btn-link btn-sm p-0 text-success text-decoration-none fw-semibold ms-1" style="font-size: 12px;" onclick="openDetailVoucherModal()">Xem tất cả &rsaquo;</button>`;
}
renderDetailVouchers();

function openDetailVoucherModal() {
    const qty = parseInt(document.getElementById('inputQty')?.value, 10) || 1;
    const estTotal = prodPrice * qty;
    const estShip = (estTotal > 0 && estTotal < 500000) ? 30000 : 0;
    openVoucherPickerModal(estTotal, estShip, renderDetailVouchers);
}

function copyVoucherCode(code) {
    saveVoucherToWallet(code);
    setAppliedVoucherCode(code);
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
    }
    renderDetailVouchers();
    showSiteToast(`Đã lưu mã ${code} vào Ví Voucher.`);
}

const scheduleBox = document.getElementById('dosageScheduleBox');
if (currentProduct.usage) {
    scheduleBox.innerHTML = `
        <div class="col-md-4"><div class="bg-white rounded p-2 border h-100"><div class="fw-bold text-success">Xuất xứ</div><div class="text-dark mt-1" style="font-size: 13px;">${currentProduct.origin || 'Chính hãng'}</div></div></div>
        <div class="col-md-4"><div class="bg-white rounded p-2 border h-100"><div class="fw-bold text-success">Quy cách</div><div class="text-dark mt-1" style="font-size: 13px;">${currentProduct.packaging || 'Hộp tiêu chuẩn'}</div></div></div>
        <div class="col-md-4"><div class="bg-white rounded p-2 border h-100"><div class="fw-bold text-success">Thương hiệu</div><div class="text-dark mt-1" style="font-size: 13px;">${currentProduct.brand || 'Chính hãng'}</div></div></div>
        <div class="col-12"><div class="bg-white rounded p-2 border"><div class="fw-bold text-success mb-1">Cách dùng và liều dùng</div><div class="text-secondary" style="font-size: 13px; line-height: 1.55;">${currentProduct.usage}</div></div></div>
    `;
} else {
    scheduleBox.innerHTML = `
        <div class="col-4 text-center"><div class="bg-white rounded p-2 border h-100"><div class="fw-bold text-success">Buổi Sáng</div><div class="text-muted mt-1" style="font-size: 12px;">1 viên sau ăn sáng</div></div></div>
        <div class="col-4 text-center"><div class="bg-white rounded p-2 border h-100"><div class="fw-bold text-success">Buổi Trưa</div><div class="text-muted mt-1" style="font-size: 12px;">Uống đủ nước</div></div></div>
        <div class="col-4 text-center"><div class="bg-white rounded p-2 border h-100"><div class="fw-bold text-success">Buổi Tối</div><div class="text-muted mt-1" style="font-size: 12px;">Nghỉ ngơi hợp lý</div></div></div>
    `;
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
    btnBuyNow.textContent = 'HẾT HÀNG';
} else {
    statusEl.textContent = 'Còn hàng';
    statusEl.className = 'text-success fw-bold';
}

btnMinus.addEventListener('click', () => {
    let val = parseInt(inputQty.value) || 1;
    if (val > 1) inputQty.value = val - 1;
});

btnPlus.addEventListener('click', () => {
    let val = parseInt(inputQty.value) || 1;
    if (val < prodStock) {
        inputQty.value = val + 1;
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
        showSiteToast('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng!', true);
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
    if (saveToCart()) {
        window.location.href = 'thanhtoan.html';
    }
});

// ĐÁNH GIÁ SẢN PHẨM - CHỈ NGƯỜI ĐÃ NHẬN HÀNG THÀNH CÔNG MỚI ĐƯỢC ĐÁNH GIÁ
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
            <a href="dangnhap.html" class="btn btn-outline-success btn-sm fw-semibold w-100">Đăng nhập ngay</a>
        `;
        return;
    }

    if (!canReview) {
        wrapper.innerHTML = `
            <h6 class="fw-bold text-dark mb-2">Viết đánh giá của bạn</h6>
            <p class="small text-muted mb-0">Chỉ khách hàng đã mua và nhận hàng thành công (đơn Hoàn tất) mới có thể viết đánh giá.</p>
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
                    <div class="fw-bold text-success mb-1" style="font-size: 12px;">Phản hồi từ An Tâm Mart ${r.shopReplyAt ? `<span class="fw-normal text-muted ms-1">(${r.shopReplyAt})</span>` : ''}</div>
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
    const comment = document.getElementById('reviewComment').value.trim();
    if (comment.length < 5) {
        showSiteToast('Vui lòng nhập nhận xét tối thiểu 5 ký tự.', true);
        return;
    }
    const allReviews = JSON.parse(localStorage.getItem('productReviews')) || {};
    const currentList = getProductReviews(prodId);
    currentList.push({
        author: localStorage.getItem('username') || 'Khách hàng',
        userEmail: getCurrentUserEmail(),
        rating: selectedReviewRating,
        date: new Date().toLocaleDateString('vi-VN'),
        comment: comment
    });
    allReviews[prodId] = currentList;
    localStorage.setItem('productReviews', JSON.stringify(allReviews));

    document.getElementById('reviewComment').value = '';
    selectReviewStar(5);
    renderReviews();
    showSiteToast('Cảm ơn bạn đã gửi đánh giá sản phẩm.');
}

function renderRelatedProducts() {
    const grid = document.getElementById('relatedProductsGrid');
    if (!grid) return;
    const sameCat = inventory.filter(p => p.id !== prodId && p.category === currentProduct.category);
    const others = inventory.filter(p => p.id !== prodId && p.category !== currentProduct.category);
    const related = [...sameCat, ...others].slice(0, 4);
    grid.innerHTML = related.map(item => renderProductCardHtml(item, { colClass: 'col-md-3 col-sm-6', onFavCb: 'renderRelatedProducts' })).join('');
}

function renderFullManufacturerSpecs() {
    const box = document.getElementById('prodFullSpecs');
    if (!box) return;
    const rows = [
        { label: 'Thương hiệu', value: currentProduct.brand },
        { label: 'Danh mục', value: currentProduct.category },
        { label: 'Xuất xứ', value: currentProduct.origin },
        { label: 'Quy cách đóng gói', value: currentProduct.packaging },
        { label: 'Thành phần chi tiết', value: currentProduct.ingredients },
        { label: 'Công dụng', value: currentProduct.uses },
        { label: 'Cách dùng và liều dùng', value: currentProduct.usage },
        { label: 'Đối tượng sử dụng', value: currentProduct.targetUsers }
    ].filter(r => r.value);

    if (rows.length > 0) {
        box.innerHTML = `
            <div class="table-responsive">
                <table class="table table-bordered align-top mb-0" style="font-size: 0.9rem;">
                    <tbody>
                        ${rows.map(r => `
                            <tr>
                                <th class="bg-light text-dark fw-semibold" style="width: 220px;">${r.label}</th>
                                <td class="text-dark" style="line-height: 1.65;">${r.value}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    const storageBox = document.getElementById('tabStorageContent');
    if (storageBox) {
        const storageText = (currentProduct.storageGuide || '').trim();
        const storageLines = storageText
            ? storageText.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
            : [
                'Bảo quản nơi khô ráo, thoáng mát, nhiệt độ dưới 30 độ C.',
                'Tránh ánh nắng trực tiếp và nơi có độ ẩm cao.',
                'Đậy kín nắp sau khi sử dụng và để xa tầm tay trẻ em.'
            ];
        storageBox.innerHTML = `<ul class="mb-0">${storageLines.map(line => `<li class="mb-1">${line}</li>`).join('')}</ul>`;
    }

    const policyBox = document.getElementById('tabPolicyContent');
    if (policyBox) {
        const policyText = (currentProduct.returnPolicy || '').trim();
        const policyLines = policyText
            ? policyText.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
            : [
                'Hỗ trợ đổi trả trong vòng 7 ngày kể từ ngày nhận hàng nếu sản phẩm còn nguyên tem niêm phong hoặc bị hư hỏng trong quá trình vận chuyển.',
                'Khách hàng được kiểm tra ngoại quan hộp và tem chống giả trước khi thanh toán.'
            ];
        policyBox.innerHTML = `<ul class="mb-2">${policyLines.map(line => `<li class="mb-1">${line}</li>`).join('')}</ul><div class="small">Xem đầy đủ quy định tại <a href="chinhsach-doitra.html" class="text-success fw-semibold">Chính sách đổi trả</a>.</div>`;
    }
}

document.addEventListener('DOMContentLoaded', function() {
    trackRecentlyViewed(prodId);
    const tabDesc = document.getElementById('tabProdDesc');
    if (tabDesc) tabDesc.textContent = currentProduct.description || 'Sản phẩm chính hãng hỗ trợ chăm sóc sức khỏe mỗi ngày.';
    renderFullManufacturerSpecs();
    updateDetailFavBtn();
    renderReviewFormAccess();
    renderReviews();
    renderRelatedProducts();
});
