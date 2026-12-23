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

const HOME_CAROUSEL_CONFIG = {
    spotlight: { trackId: 'spotlightProductsGrid', dotsId: 'spotlightDots' },
    newArrivals: { trackId: 'newArrivalsGrid', dotsId: 'newArrivalsDots' },
    vouchers: { trackId: 'homeVouchersGrid', dotsId: '' }
};
let spotlightTop4Ids = new Set();

function getCarouselMetrics(track) {
    if (!track) return { totalPages: 1, currentPage: 0, pagePositions: [0] };
    const items = Array.from(track.children);
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    if (items.length === 0 || maxScroll <= 8) {
        return { totalPages: 1, currentPage: 0, pagePositions: [0] };
    }
    const firstItemW = items[0].getBoundingClientRect().width || 240;
    const perView = Math.max(1, Math.round((track.clientWidth + 16) / (firstItemW + 16)));
    const totalPages = Math.max(1, Math.ceil(items.length / perView));
    const pagePositions = [];
    for (let p = 0; p < totalPages; p++) {
        const targetIdx = Math.min(items.length - 1, p * perView);
        const pos = Math.min(maxScroll, Math.max(0, items[targetIdx].offsetLeft - 2));
        pagePositions.push(pos);
    }
    let currentPage = 0;
    let bestDiff = Infinity;
    pagePositions.forEach((pos, idx) => {
        const diff = Math.abs(track.scrollLeft - pos);
        if (diff < bestDiff) {
            bestDiff = diff;
            currentPage = idx;
        }
    });
    return { totalPages, currentPage, pagePositions };
}

function updateHomeCarouselState(key) {
    const cfg = HOME_CAROUSEL_CONFIG[key];
    if (!cfg || !cfg.dotsId) return;
    const track = document.getElementById(cfg.trackId);
    const dotsEl = document.getElementById(cfg.dotsId);
    if (!track || !dotsEl) return;

    const { totalPages, currentPage } = getCarouselMetrics(track);
    if (totalPages <= 1) {
        dotsEl.innerHTML = '';
        return;
    }
    dotsEl.innerHTML = Array.from({ length: totalPages }, (_, idx) => `
        <button type="button" class="home-slider-dot ${idx === currentPage ? 'active' : ''}" onclick="goToHomeCarouselPage('${key}', ${idx})" aria-label="Trang ${idx + 1}"></button>
    `).join('');
}

function goToHomeCarouselPage(key, pageIdx) {
    const cfg = HOME_CAROUSEL_CONFIG[key];
    if (!cfg) return;
    const track = document.getElementById(cfg.trackId);
    if (!track) return;
    const { pagePositions } = getCarouselMetrics(track);
    const safeIdx = Math.max(0, Math.min(pagePositions.length - 1, pageIdx));
    track.scrollTo({ left: pagePositions[safeIdx], behavior: 'smooth' });
}

function slideHomeCarousel(key, direction) {
    const cfg = HOME_CAROUSEL_CONFIG[key];
    if (!cfg) return;
    const track = document.getElementById(cfg.trackId);
    if (!track) return;
    const { totalPages, currentPage, pagePositions } = getCarouselMetrics(track);
    if (totalPages <= 1) return;

    let nextIdx = currentPage + (direction > 0 ? 1 : -1);
    if (nextIdx >= totalPages) nextIdx = 0;
    if (nextIdx < 0) nextIdx = totalPages - 1;
    track.scrollTo({ left: pagePositions[nextIdx], behavior: 'smooth' });
}

function bindHomeCarouselListeners() {
    Object.keys(HOME_CAROUSEL_CONFIG).forEach(key => {
        const cfg = HOME_CAROUSEL_CONFIG[key];
        const track = document.getElementById(cfg.trackId);
        if (!track || track.dataset.sliderBound) return;
        track.dataset.sliderBound = 'true';
        track.addEventListener('scroll', () => updateHomeCarouselState(key), { passive: true });
        updateHomeCarouselState(key);
    });
    window.addEventListener('resize', () => {
        Object.keys(HOME_CAROUSEL_CONFIG).forEach(updateHomeCarouselState);
    });
}

function extractNumericProductOrder(id) {
    const m = String(id || '').match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
}

function renderNewArrivalsProducts() {
    const grid = document.getElementById('newArrivalsGrid');
    if (!grid) return;
    const products = initInventoryCommon().slice();
    products.sort((a, b) => {
        const timeA = Number(a.createdAt) || 0;
        const timeB = Number(b.createdAt) || 0;
        if (timeB !== timeA) return timeB - timeA;
        return extractNumericProductOrder(b.id) - extractNumericProductOrder(a.id);
    });
    const newest12 = products.slice(0, 12);
    grid.innerHTML = newest12.map(item => renderProductCardHtml(item, {
        colClass: 'home-slider-item',
        onFavCb: 'renderNewArrivalsProducts',
        showNewBadge: true
    })).join('');
    setTimeout(() => updateHomeCarouselState('newArrivals'), 40);
}

function renderFeaturedProducts() {
    const grid = document.getElementById('featuredProductsGrid');
    const viewAll = document.getElementById('featuredViewAllLink');
    const products = initInventoryCommon();
    let list;
    if (activeHomeTab === 'bestseller') {
        const sorted = products.slice().sort((a, b) => (parseInt(b.sold) || 0) - (parseInt(a.sold) || 0));
        const deduped = sorted.filter(p => !spotlightTop4Ids.has(p.id));
        list = (deduped.length >= 8 ? deduped : sorted).slice(0, 8);
        if (viewAll) {
            viewAll.href = 'src/html/sanpham.html';
            viewAll.innerHTML = `Xem tất cả ${products.length} sản phẩm &rarr;`;
        }
    } else {
        list = products.filter(p => p.category === activeHomeTab).slice(0, 8);
        if (viewAll) {
            viewAll.href = 'src/html/sanpham.html?cat=' + encodeURIComponent(activeHomeTab);
            viewAll.innerHTML = `Xem tất cả nhóm này &rarr;`;
        }
    }
    grid.innerHTML = list.map(item => renderProductCardHtml(item, { colClass: 'col-6 col-md-3', onFavCb: 'renderFeaturedProducts' })).join('');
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
    const top12 = products.slice(0, 12);
    spotlightTop4Ids = new Set(top12.slice(0, 4).map(p => p.id));
    grid.innerHTML = top12.map(item => renderProductCardHtml(item, { colClass: 'home-slider-item', onFavCb: 'renderSpotlightProducts' })).join('');
    setTimeout(() => updateHomeCarouselState('spotlight'), 40);
}

function renderHotDealsProducts() {
    const grid = document.getElementById('hotDealsProductsGrid');
    if (!grid) return;
    const sorted = initInventoryCommon()
        .slice()
        .sort((a, b) => (parseInt(b.discountPercent) || 0) - (parseInt(a.discountPercent) || 0));
    const deduped = sorted.filter(p => !spotlightTop4Ids.has(p.id));
    const deals = (deduped.length >= 4 ? deduped : sorted).slice(0, 4);
    grid.innerHTML = deals.map(item => renderProductCardHtml(item, { colClass: 'col-6 col-md-3', onFavCb: 'renderHotDealsProducts' })).join('');
}


function renderHomeVouchers() {
    const grid = document.getElementById('homeVouchersGrid');
    if (!grid) return;
    grid.innerHTML = VOUCHERS_LIST.map(v => {
        const isSaved = isVoucherSaved(v.code);
        const stubTheme = v.theme === 'shipping' ? 'theme-shipping' : (v.theme === 'gold' ? 'theme-gold' : '');
        const actionBtn = isSaved
            ? `<button type="button" class="btn btn-success btn-sm text-nowrap fw-semibold py-1 px-2" style="font-size: 11px;" onclick="useHomeVoucher('${v.code}')">Dùng ngay</button>`
            : `<button type="button" class="btn btn-outline-success btn-sm text-nowrap fw-semibold py-1 px-2" style="font-size: 11px;" onclick="claimHomeVoucher('${v.code}')">Lưu mã</button>`;
        return `
            <div class="home-voucher-item">
                <div class="voucher-ticket h-100">
                    <div class="voucher-ticket-stub ${stubTheme}">
                        <div class="voucher-ticket-val">${v.shortVal}</div>
                        <span class="voucher-ticket-tag">${v.tag}</span>
                    </div>
                    <div class="voucher-ticket-body">
                        <div class="d-flex justify-content-between align-items-start gap-2">
                            <div class="min-w-0">
                                <button type="button" class="voucher-code-pill mb-1 border-0" onclick="copyHomeVoucherCode('${v.code}')" title="Nhấn để sao chép mã">${v.code}</button>
                                <div class="fw-bold text-dark small text-truncate">${v.title}</div>
                                <div class="text-muted" style="font-size: 11px;">${v.minOrder > 0 ? `Đơn từ ${v.minOrder.toLocaleString('vi-VN')}đ` : 'Mọi đơn hàng'} · HSD: ${formatVoucherExpiry(v.expiry)}</div>
                            </div>
                            ${actionBtn}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function copyHomeVoucherCode(code) {
    saveVoucherToWallet(code);
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).catch(() => {});
    }
    renderHomeVouchers();
    showSiteToast(`Đã sao chép và lưu mã ${code}.`);
}

function claimHomeVoucher(code) {
    saveVoucherToWallet(code);
    if (!getAppliedVoucherCode()) {
        setAppliedVoucherCode(code);
    }
    renderHomeVouchers();
    showSiteToast(`Đã lưu mã ${code}. Nhấn "Dùng ngay" để áp dụng cho đơn hàng.`);
}

function useHomeVoucher(code) {
    if (typeof isAdminUser === 'function' && isAdminUser()) {
        showSiteToast('Tài khoản quản trị viên không thể thực hiện mua hàng.', true);
        return;
    }
    saveVoucherToWallet(code);
    setAppliedVoucherCode(code);
    const hasCart = getCartItems().length > 0;
    window.location.href = hasCart ? 'src/html/giohang.html' : 'src/html/sanpham.html';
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
    grid.innerHTML = recent.map(item => renderProductCardHtml(item, { colClass: 'col-6 col-md-3', onFavCb: 'renderRecentlyViewed' })).join('');
}

let latestCoursePlan = null;

function getPlannerBaseDate() {
    const val = document.getElementById('plannerStartDate')?.value;
    if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
        const [y, m, d] = val.split('-').map(Number);
        return new Date(y, m - 1, d);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function addDaysToBase(days) {
    const d = getPlannerBaseDate();
    d.setDate(d.getDate() + days);
    return d;
}

function formatDateAfterDays(days) {
    const d = addDaysToBase(days);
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
        doseLabel.textContent = `Liều dùng khuyến cáo (${profile.unit} / ngày)`;
    }
}

function getRecommendedCourseDays(product, profile) {
    if (profile.maxCourseDays) return profile.maxCourseDays;
    const dose = profile.defaultDose || 1;
    const perBoxDays = Math.max(1, Math.floor((profile.totalUnits || 60) / dose));
    if (profile.openShelfLifeDays && profile.openShelfLifeDays <= 30) return profile.openShelfLifeDays;
    if (perBoxDays <= 20) return 30;
    if (perBoxDays <= 45) return 60;
    return 90;
}

function applyRecommendedCourseDays(product) {
    const daysSelect = document.getElementById('plannerDays');
    const customWrap = document.getElementById('plannerCustomDaysWrap');
    const customInput = document.getElementById('plannerCustomDays');
    if (!daysSelect) return;
    const profile = typeof getProductDosageProfile === 'function'
        ? getProductDosageProfile(product)
        : { totalUnits: 60, defaultDose: 1 };
    const recDays = getRecommendedCourseDays(product, profile);
    const presets = ['15', '30', '60', '90', '180'];
    if (presets.includes(String(recDays))) {
        daysSelect.value = String(recDays);
        if (customWrap) customWrap.style.display = 'none';
    } else {
        daysSelect.value = 'custom';
        if (customInput) customInput.value = recDays;
        if (customWrap) customWrap.style.display = 'flex';
    }
}

function handlePlannerDaysChange() {
    const daysSelect = document.getElementById('plannerDays');
    const customWrap = document.getElementById('plannerCustomDaysWrap');
    const customInput = document.getElementById('plannerCustomDays');
    const isCustom = daysSelect && daysSelect.value === 'custom';
    if (customWrap) customWrap.style.display = isCustom ? 'flex' : 'none';
    if (isCustom && customInput) customInput.focus();
    updateCoursePlanner();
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
    applyRecommendedCourseDays(product);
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
    const startEl = document.getElementById('plannerStartDate');
    if (startEl && !startEl.value) {
        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        startEl.value = `${yyyy}-${mm}-${dd}`;
    }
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
    const daysVal = document.getElementById('plannerDays').value;
    const customDaysRaw = parseInt(document.getElementById('plannerCustomDays')?.value, 10);
    const days = daysVal === 'custom'
        ? Math.min(365, Math.max(1, isNaN(customDaysRaw) ? 30 : customDaysRaw))
        : (parseInt(daysVal, 10) || 90);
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
        usageEl.innerHTML = `<strong>Cách dùng:</strong> ${product.usage || 'Theo hướng dẫn in trên bao bì sản phẩm.'}`;
    }
    const warningEl = document.getElementById('plannerWarningBox');
    if (warningEl) {
        const warnings = [];
        if (profile.maxCourseDays && days > profile.maxCourseDays) {
            warnings.push(`Lưu ý liệu trình: ${profile.courseNote || `Chỉ nên dùng liên tục tối đa ${profile.maxCourseDays} ngày/đợt.`}`);
        } else if (profile.courseNote) {
            warnings.push(`Lưu ý: ${profile.courseNote}`);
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

    const remindDays = Math.max(1, effectiveDaysPerBox - 3);
    latestCoursePlan = { product, boxesNeeded, boxLabel, bestVoucher, effectiveDaysPerBox, remindDays, days };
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
    if (typeof isAdminUser === 'function' && isAdminUser()) {
        showSiteToast('Tài khoản quản trị viên không thể thực hiện mua hàng.', true);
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
    renderSpotlightProducts();
    renderHomeVouchers();
    renderHotDealsProducts();
    renderHomeProductTabs();
    renderFeaturedProducts();
    renderNewArrivalsProducts();
    renderRecentlyViewed();
    initCoursePlanner();
    bindHomeCarouselListeners();
});
