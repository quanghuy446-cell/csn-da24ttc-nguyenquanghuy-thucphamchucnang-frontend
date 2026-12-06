const HOME_TABS = [
    { key: 'bestseller', label: 'Bán chạy nhất', cat: '' },
    { key: 'Tăng đề kháng và Miễn dịch', label: 'Tăng đề kháng', cat: 'Tăng đề kháng và Miễn dịch' },
    { key: 'Bổ não và Tăng cường trí nhớ', label: 'Bổ não', cat: 'Bổ não và Tăng cường trí nhớ' },
    { key: 'Bổ mắt và Sức khỏe thị lực', label: 'Bổ mắt', cat: 'Bổ mắt và Sức khỏe thị lực' },
    { key: 'Đẹp da, Tóc và Móng', label: 'Đẹp da, Tóc, Móng', cat: 'Đẹp da, Tóc và Móng' },
    { key: 'Tim mạch và Tuần hoàn', label: 'Tim mạch', cat: 'Tim mạch và Tuần hoàn' },
    { key: 'Xương khớp và Cơ bắp', label: 'Xương khớp', cat: 'Xương khớp và Cơ bắp' },
    { key: 'Mẹ bầu và Em bé', label: 'Mẹ bầu và Em bé', cat: 'Mẹ bầu và Em bé' },
    { key: 'Thể thao và Kiểm soát cân nặng', label: 'Thể thao', cat: 'Thể thao và Kiểm soát cân nặng' }
];
let activeHomeTab = 'bestseller';

function selectHomeTab(key) {
    activeHomeTab = key;
    renderHomeProductTabs();
    renderFeaturedProducts();
}

function renderHomeProductTabs() {
    const bar = document.getElementById('homeProductTabs');
    if (!bar) return;
    bar.innerHTML = HOME_TABS.map(t => `
        <button type="button" class="home-prod-tab ${activeHomeTab === t.key ? 'active' : ''}" onclick="selectHomeTab('${t.key}')">${t.label}</button>
    `).join('');
}

function renderFeaturedProducts() {
    const grid = document.getElementById('featuredProductsGrid');
    const viewAll = document.getElementById('featuredViewAllLink');
    const products = initInventoryCommon();
    let list;
    if (activeHomeTab === 'bestseller') {
        list = products.slice().sort((a, b) => (parseInt(b.sold) || 0) - (parseInt(a.sold) || 0)).slice(0, 8);
        if (viewAll) viewAll.href = 'src/html/sanpham.html';
    } else {
        list = products.filter(p => p.category === activeHomeTab).slice(0, 8);
        if (viewAll) viewAll.href = 'src/html/sanpham.html?cat=' + encodeURIComponent(activeHomeTab);
    }
    grid.innerHTML = list.map(item => renderProductCardHtml(item, { colClass: 'col-md-3 col-sm-6', onFavCb: 'renderFeaturedProducts' })).join('');
}

function renderSpotlightProducts() {
    const grid = document.getElementById('spotlightProductsGrid');
    if (!grid) return;

    const products = initInventoryCommon().map(p => {
        const clicks = getProductClickCount(p.id);
        const sold = parseInt(p.sold) || 0;
        const realReviews = getProductReviews(p.id).length;
        const reviews = realReviews > 0 ? realReviews : (parseInt(p.reviewCount) || 0);
        const score = clicks * 3 + sold * 2 + reviews * 5;
        return { ...p, _score: score };
    });

    products.sort((a, b) => b._score - a._score);
    const top4 = products.slice(0, 4);
    grid.innerHTML = top4.map(item => renderProductCardHtml(item, { colClass: 'col-md-3 col-sm-6', onFavCb: 'renderSpotlightProducts' })).join('');
}

function renderHotDealsProducts() {
    const grid = document.getElementById('hotDealsProductsGrid');
    if (!grid) return;
    const deals = initInventoryCommon()
        .slice()
        .sort((a, b) => (parseInt(b.discountPercent) || 0) - (parseInt(a.discountPercent) || 0))
        .slice(0, 4);
    grid.innerHTML = deals.map(item => renderProductCardHtml(item, { colClass: 'col-md-3 col-sm-6', onFavCb: 'renderHotDealsProducts' })).join('');
}

function renderHomeCategories() {
    const grid = document.getElementById('homeCategoriesGrid');
    if (!grid) return;
    const products = initInventoryCommon();
    grid.innerHTML = PRODUCT_CATEGORIES.map(c => {
        const count = products.filter(p => p.category === c.name).length;
        return `
            <a href="src/html/sanpham.html?cat=${encodeURIComponent(c.name)}" class="health-need-pill">
                <span>${c.name}</span>
                <span class="pill-count">${count}</span>
            </a>
        `;
    }).join('');
}

function renderHomeVouchers() {
    const grid = document.getElementById('homeVouchersGrid');
    if (!grid) return;
    grid.innerHTML = VOUCHERS_LIST.map(v => {
        const isSaved = isVoucherSaved(v.code);
        const stubTheme = v.theme === 'shipping' ? 'theme-shipping' : (v.theme === 'gold' ? 'theme-gold' : '');
        return `
            <div class="col-xl-4 col-md-6">
                <div class="voucher-ticket h-100">
                    <div class="voucher-ticket-stub ${stubTheme}">
                        <div class="voucher-ticket-val">${v.shortVal}</div>
                        <span class="voucher-ticket-tag">${v.tag}</span>
                    </div>
                    <div class="voucher-ticket-body">
                        <div class="d-flex justify-content-between align-items-start gap-2">
                            <div class="min-w-0">
                                <span class="voucher-code-pill mb-1">${v.code}</span>
                                <div class="fw-bold text-dark small text-truncate">${v.title}</div>
                                <div class="text-muted" style="font-size: 11px;">${v.minOrder > 0 ? `Đơn từ ${v.minOrder.toLocaleString('vi-VN')}đ` : 'Mọi đơn hàng'} · HSD: ${formatVoucherExpiry(v.expiry)}</div>
                            </div>
                            <button type="button" class="btn ${isSaved ? 'btn-success' : 'btn-outline-success'} btn-sm text-nowrap fw-semibold py-1 px-2" style="font-size: 11px;" onclick="claimHomeVoucher('${v.code}')">
                                ${isSaved ? '&#10003; Đã lưu' : 'Lưu mã'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function claimHomeVoucher(code) {
    saveVoucherToWallet(code);
    if (!getAppliedVoucherCode()) {
        setAppliedVoucherCode(code);
    }
    renderHomeVouchers();
    showSiteToast(`Đã lưu mã ${code} vào Ví Voucher. Chọn áp dụng ngay trong giỏ hàng!`);
}

function renderRecentlyViewed() {
    const section = document.getElementById('recentlyViewedSection');
    const grid = document.getElementById('recentlyViewedGrid');
    if (!section || !grid) return;
    const recent = getRecentlyViewedProducts();
    if (recent.length === 0) {
        section.style.display = 'none';
        return;
    }
    section.style.display = 'block';
    grid.innerHTML = recent.map(item => renderProductCardHtml(item, { colClass: 'col-md-3 col-sm-6', onFavCb: 'renderRecentlyViewed' })).join('');
}

let latestCoursePlan = null;

function formatDateAfterDays(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
}

function togglePlannerPicker() {
    const dropdown = document.getElementById('plannerPickerDropdown');
    const btn = document.getElementById('plannerPickerBtn');
    const isOpen = dropdown.classList.contains('open');
    dropdown.classList.toggle('open', !isOpen);
    btn.classList.toggle('open', !isOpen);
    if (!isOpen) {
        const searchEl = document.getElementById('plannerPickerSearch');
        searchEl.value = '';
        filterPlannerProducts('');
        setTimeout(() => searchEl.focus(), 40);
    }
}

function filterPlannerProducts(keyword) {
    const listEl = document.getElementById('plannerPickerList');
    if (!listEl) return;
    const products = initInventoryCommon();
    const currentId = document.getElementById('plannerProduct').value;
    const q = normalizeSearchText(keyword);
    const filtered = q
        ? products.filter(p => normalizeSearchText(`${p.name || ''} ${p.brand || ''} ${p.category || ''}`).includes(q))
        : products;
    if (filtered.length === 0) {
        listEl.innerHTML = '<div class="p-3 text-center text-muted small">Không tìm thấy sản phẩm phù hợp.</div>';
        return;
    }
    listEl.innerHTML = filtered.map(p => `
        <button type="button" class="planner-picker-item ${p.id === currentId ? 'active' : ''}" onclick="selectPlannerProduct('${p.id}')">
            <img src="${p.img}" alt="" class="planner-picker-thumb">
            <div class="flex-grow-1 min-w-0">
                <div class="small fw-semibold text-dark text-truncate">${p.name}</div>
                <div class="text-muted" style="font-size: 11px;">${p.packaging || ''} &bull; <span class="text-danger fw-bold">${(parseInt(p.price) || 0).toLocaleString('vi-VN')}đ</span></div>
            </div>
        </button>
    `).join('');
}

function formatDecimalVN(num) {
    return Number.isInteger(num) ? String(num) : String(num).replace('.', ',');
}

function populatePlannerDoseOptions(product) {
    const doseSelect = document.getElementById('plannerDailyDose');
    const doseLabel = document.getElementById('plannerDoseLabel');
    if (!doseSelect) return;
    const profile = typeof getProductDosageProfile === 'function'
        ? getProductDosageProfile(product)
        : { totalUnits: 60, unit: 'viên', boxLabel: 'hộp', defaultDose: 1, doseOptions: [{ value: 1, label: '1 viên / ngày' }] };
    const options = Array.isArray(profile.doseOptions) && profile.doseOptions.length > 0
        ? profile.doseOptions
        : [{ value: profile.defaultDose || 1, label: `${formatDecimalVN(profile.defaultDose || 1)} ${profile.unit} / ngày` }];
    doseSelect.innerHTML = options.map(opt =>
        `<option value="${opt.value}" ${opt.value === profile.defaultDose ? 'selected' : ''}>${opt.label}</option>`
    ).join('');
    if (doseLabel) {
        doseLabel.textContent = `Liều dùng khuyến cáo (${profile.unit} / ngày — theo NSX)`;
    }
}

function selectPlannerProduct(prodId) {
    const products = initInventoryCommon();
    const product = products.find(p => p.id === prodId) || products[0];
    if (!product) return;
    document.getElementById('plannerProduct').value = product.id;
    document.getElementById('plannerPickerThumb').src = product.img;
    document.getElementById('plannerPickerName').textContent = product.name;
    document.getElementById('plannerPickerPrice').textContent = (parseInt(product.price) || 0).toLocaleString('vi-VN') + 'đ';
    document.getElementById('plannerPickerDropdown').classList.remove('open');
    document.getElementById('plannerPickerBtn').classList.remove('open');
    populatePlannerDoseOptions(product);
    updateCoursePlanner();
}

document.addEventListener('click', function (e) {
    const wrap = document.getElementById('plannerPickerWrap');
    if (wrap && !wrap.contains(e.target)) {
        document.getElementById('plannerPickerDropdown')?.classList.remove('open');
        document.getElementById('plannerPickerBtn')?.classList.remove('open');
    }
});

function initCoursePlanner() {
    const products = initInventoryCommon();
    if (products.length > 0) {
        selectPlannerProduct(products[0].id);
    }
}

function updateCoursePlanner() {
    const products = initInventoryCommon();
    const prodId = document.getElementById('plannerProduct').value;
    const product = products.find(p => p.id === prodId) || products[0];
    if (!product) return;

    const profile = typeof getProductDosageProfile === 'function'
        ? getProductDosageProfile(product)
        : { totalUnits: 60, unit: 'viên', boxLabel: 'hộp', defaultDose: 1, doseOptions: [{ value: 1, label: '1 viên / ngày' }] };

    const people = parseInt(document.getElementById('plannerPeople').value, 10) || 1;
    const dailyDose = parseFloat(document.getElementById('plannerDailyDose').value) || profile.defaultDose || 1;
    const days = parseInt(document.getElementById('plannerDays').value, 10) || 90;
    const unitsPerBox = profile.totalUnits || 60;
    const unitName = profile.unit || 'viên';
    const boxLabel = profile.boxLabel || 'hộp';

    const dailyTotal = people * dailyDose;
    const rawDaysPerBox = Math.max(1, Math.floor(unitsPerBox / dailyTotal));
    const hasShelfCap = Boolean(profile.openShelfLifeDays && rawDaysPerBox > profile.openShelfLifeDays);
    const effectiveDaysPerBox = hasShelfCap ? profile.openShelfLifeDays : rawDaysPerBox;

    const totalUnitsNeeded = Math.round(dailyTotal * days * 10) / 10;
    const boxesByVolume = Math.max(1, Math.ceil(totalUnitsNeeded / unitsPerBox));
    const boxesByShelfLife = hasShelfCap ? Math.max(1, Math.ceil(days / effectiveDaysPerBox)) : 1;
    const boxesNeeded = Math.max(boxesByVolume, boxesByShelfLife);

    const totalPurchasedUnits = boxesNeeded * unitsPerBox;
    const totalCoveredDays = hasShelfCap
        ? boxesNeeded * effectiveDaysPerBox
        : Math.floor(totalPurchasedUnits / dailyTotal);

    const price = parseInt(product.price, 10) || 0;
    const rawTotal = boxesNeeded * price;
    const bestVoucher = getBestVoucherForAmount(rawTotal);
    const discount = bestVoucher ? bestVoucher.discount : 0;
    const finalTotal = Math.max(0, rawTotal - discount);
    const costPerDay = Math.round(finalTotal / Math.max(1, totalCoveredDays));

    const noteEl = document.getElementById('plannerPackagingNote');
    if (noteEl) {
        const detailText = profile.specDetail || product.packaging || `${boxLabel} tiêu chuẩn`;
        noteEl.textContent = `Quy cách chuẩn: ${unitsPerBox} ${unitName} / ${boxLabel} (${detailText}).`;
    }
    const usageEl = document.getElementById('plannerUsageBox');
    if (usageEl) {
        usageEl.innerHTML = `<strong>Cách dùng NSX:</strong> ${product.usage || 'Theo hướng dẫn in trên bao bì sản phẩm.'}`;
    }
    const warningEl = document.getElementById('plannerWarningBox');
    if (warningEl) {
        const warnings = [];
        if (profile.maxCourseDays && days > profile.maxCourseDays) {
            warnings.push(`Lưu ý liệu trình: ${profile.courseNote || `Chỉ nên dùng liên tục tối đa ${profile.maxCourseDays} ngày/đợt.`}`);
        } else if (profile.courseNote) {
            warnings.push(`Lưu ý NSX: ${profile.courseNote}`);
        }
        if (hasShelfCap) {
            warnings.push(`Do hạn dùng sau mở nắp là ${profile.openShelfLifeDays} ngày/${boxLabel}, số ${boxLabel} đã được tính theo chu kỳ mở nắp thay vì dùng cạn thể tích.`);
        }
        if (warnings.length > 0) {
            warningEl.style.display = 'block';
            warningEl.textContent = warnings.join(' ');
        } else {
            warningEl.style.display = 'none';
        }
    }

    latestCoursePlan = { product, boxesNeeded, boxLabel, bestVoucher };

    const remindDays = Math.max(1, effectiveDaysPerBox - 3);
    const surplusDays = totalCoveredDays - days;

    document.getElementById('plannerBoxBadge').textContent = `Cần ${boxesNeeded} ${boxLabel}`;
    document.getElementById('plannerCostPerDay').textContent = `${costPerDay.toLocaleString('vi-VN')}đ / ngày`;
    document.getElementById('plannerPerBoxDays').textContent = `1 ${boxLabel} dùng khoảng ${effectiveDaysPerBox} ngày (${people} người × ${formatDecimalVN(dailyDose)} ${unitName}/ngày)`;
    document.getElementById('plannerFirstBoxLabel').textContent = `Ngày dự kiến hết ${boxLabel} đầu tiên`;
    document.getElementById('plannerFirstBoxEnd').textContent = formatDateAfterDays(effectiveDaysPerBox);
    document.getElementById('plannerCourseEnd').textContent = surplusDays > 0
        ? `Nhắc đặt lại trước 3 ngày: ${formatDateAfterDays(remindDays)} • Tổng ${boxesNeeded} ${boxLabel} đủ dùng ${totalCoveredDays} ngày`
        : `Nhắc đặt lại trước 3 ngày: ${formatDateAfterDays(remindDays)} • Hết liệu trình: ${formatDateAfterDays(days)}`;
    document.getElementById('plannerTotalConsumption').textContent = `${formatDecimalVN(totalUnitsNeeded)} ${unitName} (${boxesNeeded} ${boxLabel} = ${totalPurchasedUnits} ${unitName})`;
    document.getElementById('plannerRawTotal').textContent = `${rawTotal.toLocaleString('vi-VN')}đ`;

    if (bestVoucher) {
        document.getElementById('plannerVoucherRow').style.display = 'flex';
        document.getElementById('plannerVoucherLabel').textContent = `Mã giảm giá tối ưu (${bestVoucher.voucher.code}):`;
        document.getElementById('plannerVoucherDiscount').textContent = `-${discount.toLocaleString('vi-VN')}đ`;
    } else {
        document.getElementById('plannerVoucherRow').style.display = 'none';
    }
    document.getElementById('plannerFinalTotal').textContent = `${finalTotal.toLocaleString('vi-VN')}đ`;
}

function addPlannedCourseToCart() {
    if (localStorage.getItem('isLoggedIn') !== 'true') {
        showSiteToast('Vui lòng đăng nhập để thêm liệu trình vào giỏ hàng!', true);
        return;
    }
    if (!latestCoursePlan) return;
    const { product, boxesNeeded, boxLabel, bestVoucher } = latestCoursePlan;
    const stock = parseInt(product.stock) || 0;
    if (stock <= 0) {
        showSiteToast('Sản phẩm này hiện đã hết hàng.', true);
        return;
    }

    let cartItems = getCartItems();
    const idx = cartItems.findIndex(c => c.id === product.id);
    const existingQty = idx !== -1 ? (parseInt(cartItems[idx].qty) || 0) : 0;
    if (existingQty + boxesNeeded > stock) {
        showSiteToast(`Kho chỉ còn ${stock} ${boxLabel} cho sản phẩm này.`, true);
        return;
    }

    if (idx !== -1) {
        cartItems[idx].qty = existingQty + boxesNeeded;
    } else {
        cartItems.push({
            id: product.id,
            name: product.name,
            price: parseInt(product.price) || 0,
            qty: boxesNeeded,
            img: product.img
        });
    }
    saveCartItems(cartItems);
    if (bestVoucher) {
        setAppliedVoucherCode(bestVoucher.voucher.code);
    }
    renderCommonAuthHeader();
    showSiteToast(`Đã thêm liệu trình ${boxesNeeded} ${boxLabel} "${product.name}" vào giỏ hàng.`);
}

function renderHeroShowcases() {
    const products = initInventoryCommon();
    const groups = [
        ['SP01', 'SP06', 'SP04'],
        ['SP28', 'SP27', 'SP22'],
        ['SP32', 'SP41', 'SP36']
    ];
    groups.forEach((ids, idx) => {
        const box = document.getElementById('heroShowcase' + idx);
        if (!box) return;
        const picked = ids.map(id => products.find(p => p.id === id)).filter(Boolean);
        box.innerHTML = picked.map(p => `
            <a href="src/html/chitiet.html?id=${encodeURIComponent(p.id)}" class="hero-prod-pedestal">
                <img src="${p.img}" alt="${p.name}">
                <div class="hero-prod-pedestal-name">${p.name}</div>
                <div class="hero-prod-pedestal-price">${(parseInt(p.price) || 0).toLocaleString('vi-VN')}đ</div>
            </a>
        `).join('');
    });
}

document.addEventListener('DOMContentLoaded', function() {
    renderHeroShowcases();
    renderHomeCategories();
    renderHomeProductTabs();
    renderFeaturedProducts();
    renderSpotlightProducts();
    renderHomeVouchers();
    renderHotDealsProducts();
    renderRecentlyViewed();
    initCoursePlanner();
});
