if (localStorage.getItem('userRole') !== 'admin') {
    window.location.href = 'dangnhap.html?mode=admin';
}

let uploadedBase64Img = '';
let editedBase64Img = '';
let restockTargetId = '';
let editTargetId = '';
let restockModalInstance = null;
let editModalInstance = null;
let chartSparkRevenue = null;
let chartSparkOrders = null;
let chartRevenueSeries = null;
let chartOrderDonut = null;
let revenueChartPeriod = 'day';
let showPrevPeriodLine = true;

function getNextAvailableProdId() {
    const inventory = initInventoryCommon();
    const usedIds = new Set(inventory.map(p => (p.id || '').toUpperCase()));
    for (let num = 1; num <= inventory.length + 1; num++) {
        const candidate = 'SP' + (num < 10 ? '0' + num : num);
        if (!usedIds.has(candidate)) return candidate;
    }
    return 'SP01';
}

function resetProductIds() {
    openConfirmModal('Đánh lại toàn bộ mã sản phẩm theo thứ tự SP01, SP02, SP03...?', function() {
        let inventory = initInventoryCommon();
        inventory.forEach((item, idx) => {
            const num = idx + 1;
            item.id = 'SP' + (num < 10 ? '0' + num : num);
        });
        localStorage.setItem('inventoryProducts', JSON.stringify(inventory));
        const newIdInput = document.getElementById('newProdId');
        if (newIdInput) newIdInput.value = getNextAvailableProdId();
        showToast('Đã đánh lại toàn bộ mã sản phẩm từ SP01!');
        renderAdminData();
    });
}

const ADMIN_SECTION_TITLES = {
    dashboard: 'Bảng Điều Khiển',
    products: 'Quản Lý Kho Hàng',
    orders: 'Đơn Hàng & Doanh Thu',
    addProduct: 'Thêm Sản Phẩm Mới',
    users: 'Khách Hàng Đăng Ký',
    reviews: 'Đánh Giá Sản Phẩm',
    contacts: 'Liên Hệ & Tư Vấn'
};

let adminProdStockFilter = 'all';
let adminProdPage = 1;
let selectedProdIds = new Set();
let adminContactFilter = 'all';
let customerDetailModalInstance = null;
let reviewReplyModalInstance = null;
let contactReplyModalInstance = null;

function toggleAdminSidebar(forceState) {
    const willOpen = typeof forceState === 'boolean' ? forceState : !document.body.classList.contains('sidebar-open');
    document.body.classList.toggle('sidebar-open', willOpen);
}

// GIỮ NGUYÊN TAB ĐANG MỞ KHI NHẤN F5
function showSection(secId, el) {
    const validSections = ['dashboard', 'products', 'orders', 'addProduct', 'users', 'reviews', 'contacts'];
    const target = validSections.includes(secId) ? secId : 'dashboard';

    document.querySelectorAll('.admin-sec').forEach(s => s.style.display = 'none');
    const targetEl = document.getElementById('sec-' + target);
    if (targetEl) targetEl.style.display = 'block';

    document.querySelectorAll('.admin-sidebar .nav-link').forEach(l => l.classList.remove('active'));
    const activeLink = el || document.querySelector(`.admin-sidebar .nav-link[data-section="${target}"]`);
    if (activeLink) activeLink.classList.add('active');

    const titleEl = document.getElementById('topbarSectionTitle');
    if (titleEl) titleEl.textContent = ADMIN_SECTION_TITLES[target] || 'Bảng Điều Khiển';

    toggleAdminSidebar(false);

    localStorage.setItem('adminActiveTab', target);
    if (window.location.hash !== '#' + target) {
        history.replaceState(null, '', '#' + target);
    }
}

function showToast(msg) {
    document.getElementById('toastMessage').textContent = msg;
    let t = document.getElementById('toastNotice');
    t.style.display = 'block';
    setTimeout(() => { t.style.display = 'none'; }, 3000);
}
function hideToast() { document.getElementById('toastNotice').style.display = 'none'; }

function handleImageUpload(event, mode = 'new') {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const maxSize = 450;
            let width = img.width;
            let height = img.height;
            if (width > maxSize || height > maxSize) {
                if (width > height) {
                    height = Math.round((height * maxSize) / width);
                    width = maxSize;
                } else {
                    width = Math.round((width * maxSize) / height);
                    height = maxSize;
                }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            if (mode === 'edit') {
                editedBase64Img = dataUrl;
                document.getElementById('editProdImgPreview').src = dataUrl;
            } else {
                uploadedBase64Img = dataUrl;
                document.getElementById('newProdImgPreview').src = dataUrl;
            }
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function handleImageUrlInput(url, mode = 'new') {
    if (mode === 'edit') {
        editedBase64Img = '';
        document.getElementById('editProdImgPreview').src = url || 'https://via.placeholder.com/200x160?text=SP';
    } else {
        uploadedBase64Img = '';
        document.getElementById('newProdImgPreview').src = url || 'https://via.placeholder.com/200x160?text=SP';
    }
}

function openEditModal(prodId) {
    let inventory = initInventoryCommon();
    let item = inventory.find(p => p.id === prodId);
    if (!item) return;

    editTargetId = prodId;
    editedBase64Img = '';
    document.getElementById('editProdIdLabel').textContent = item.id;
    const defaultStorage = 'Bảo quản nơi khô ráo, thoáng mát, nhiệt độ dưới 30 độ C.\nTránh ánh nắng trực tiếp và nơi có độ ẩm cao.\nĐậy kín nắp sau khi sử dụng và để xa tầm tay trẻ em.';
    const defaultReturnPolicy = 'Hỗ trợ đổi trả trong vòng 7 ngày kể từ ngày nhận hàng nếu sản phẩm còn nguyên tem niêm phong hoặc hư hỏng khi vận chuyển.\nKhách hàng được kiểm tra ngoại quan hộp và tem chống giả trước khi thanh toán.';

    document.getElementById('editProdId').value = item.id || '';
    document.getElementById('editProdName').value = item.name || '';
    document.getElementById('editProdBrand').value = item.brand || 'Chính hãng';
    document.getElementById('editProdCategory').value = item.category || 'Tăng đề kháng và Miễn dịch';
    document.getElementById('editProdPrice').value = item.price || 0;
    document.getElementById('editProdDiscount').value = item.discountPercent || 0;
    document.getElementById('editProdStock').value = item.stock || 0;
    document.getElementById('editProdOrigin').value = item.origin || '';
    document.getElementById('editProdPackaging').value = item.packaging || '';
    document.getElementById('editProdDesc').value = item.description || '';
    document.getElementById('editProdIngredients').value = item.ingredients || '';
    document.getElementById('editProdUses').value = item.uses || '';
    document.getElementById('editProdUsage').value = item.usage || '';
    document.getElementById('editProdTargetUsers').value = item.targetUsers || '';
    document.getElementById('editProdStorage').value = item.storageGuide || defaultStorage;
    document.getElementById('editProdReturnPolicy').value = item.returnPolicy || defaultReturnPolicy;
    document.getElementById('editProdImgFile').value = '';
    document.getElementById('editProdImgUrl').value = (item.img && !item.img.startsWith('data:')) ? item.img : '';
    document.getElementById('editProdImgPreview').src = item.img || 'https://via.placeholder.com/200x160?text=SP';

    const firstTabBtn = document.getElementById('editTabBasicBtn');
    if (firstTabBtn) bootstrap.Tab.getOrCreateInstance(firstTabBtn).show();

    if (!editModalInstance) {
        editModalInstance = new bootstrap.Modal(document.getElementById('editProductModal'));
    }
    editModalInstance.show();
}

function saveEditedProduct(e) {
    e.preventDefault();
    let inventory = initInventoryCommon();
    let idx = inventory.findIndex(p => p.id === editTargetId);
    if (idx === -1) return;

    const newId = document.getElementById('editProdId').value.trim().toUpperCase();
    if (!newId) return;
    if (inventory.some((p, i) => i !== idx && (p.id || '').toUpperCase() === newId)) {
        showToast(`Mã sản phẩm "${newId}" đã tồn tại!`);
        return;
    }

    const newUrl = document.getElementById('editProdImgUrl').value.trim();
    const currentImg = inventory[idx].img;
    const finalImg = editedBase64Img || newUrl || currentImg || 'https://via.placeholder.com/200x160?text=SP';
    const price = parseInt(document.getElementById('editProdPrice').value) || 0;
    const discountPercent = Math.min(80, Math.max(0, parseInt(document.getElementById('editProdDiscount').value) || 0));
    const originalPrice = discountPercent > 0 ? Math.round(price / (1 - discountPercent / 100) / 1000) * 1000 : price;

    inventory[idx].id = newId;
    inventory[idx].name = document.getElementById('editProdName').value.trim();
    inventory[idx].brand = document.getElementById('editProdBrand').value.trim() || 'Chính hãng';
    inventory[idx].category = document.getElementById('editProdCategory').value;
    inventory[idx].price = price;
    inventory[idx].discountPercent = discountPercent;
    inventory[idx].originalPrice = originalPrice;
    inventory[idx].stock = parseInt(document.getElementById('editProdStock').value) || 0;
    inventory[idx].origin = document.getElementById('editProdOrigin').value.trim();
    inventory[idx].packaging = document.getElementById('editProdPackaging').value.trim();
    inventory[idx].description = document.getElementById('editProdDesc').value.trim();
    inventory[idx].ingredients = document.getElementById('editProdIngredients').value.trim();
    inventory[idx].uses = document.getElementById('editProdUses').value.trim();
    inventory[idx].usage = document.getElementById('editProdUsage').value.trim();
    inventory[idx].targetUsers = document.getElementById('editProdTargetUsers').value.trim();
    inventory[idx].storageGuide = document.getElementById('editProdStorage').value.trim();
    inventory[idx].returnPolicy = document.getElementById('editProdReturnPolicy').value.trim();
    inventory[idx].img = finalImg;

    localStorage.setItem('inventoryProducts', JSON.stringify(inventory));
    if (editModalInstance) editModalInstance.hide();
    showToast(`Đã cập nhật thông tin "${inventory[idx].name}"!`);
    renderAdminData();
}

function openRestockModal(prodId) {
    let inventory = initInventoryCommon();
    let item = inventory.find(p => p.id === prodId);
    if (!item) return;

    restockTargetId = prodId;
    document.getElementById('restockProdName').textContent = item.name;
    document.getElementById('restockCurrentQty').textContent = item.stock;
    document.getElementById('restockAddAmount').value = 10;

    if (!restockModalInstance) {
        restockModalInstance = new bootstrap.Modal(document.getElementById('restockModal'));
    }
    restockModalInstance.show();
}

let confirmModalInstance = null;
let pendingConfirmAction = null;

function openConfirmModal(message, onConfirm) {
    document.getElementById('confirmActionText').textContent = message;
    pendingConfirmAction = onConfirm;
    if (!confirmModalInstance) {
        confirmModalInstance = new bootstrap.Modal(document.getElementById('confirmActionModal'));
        document.getElementById('confirmActionBtn').addEventListener('click', function() {
            if (pendingConfirmAction) pendingConfirmAction();
            pendingConfirmAction = null;
            confirmModalInstance.hide();
        });
    }
    confirmModalInstance.show();
}

function confirmRestock() {
    let addQty = parseInt(document.getElementById('restockAddAmount').value);
    if (isNaN(addQty) || addQty < 1) {
        showToast('Vui lòng nhập số lượng hợp lệ!');
        return;
    }
    let inventory = initInventoryCommon();
    let idx = inventory.findIndex(p => p.id === restockTargetId);
    if (idx !== -1) {
        inventory[idx].stock = (parseInt(inventory[idx].stock) || 0) + addQty;
        localStorage.setItem('inventoryProducts', JSON.stringify(inventory));
        showToast(`Đã nhập thêm ${addQty} sản phẩm "${inventory[idx].name}" vào kho!`);
        renderAdminData();
    }
    if (restockModalInstance) restockModalInstance.hide();
}

function deleteProduct(prodId) {
    openConfirmModal('Bạn có chắc muốn xóa sản phẩm này khỏi kho?', function() {
        let inventory = initInventoryCommon();
        inventory = inventory.filter(p => p.id !== prodId);
        localStorage.setItem('inventoryProducts', JSON.stringify(inventory));
        showToast('Đã xóa sản phẩm khỏi kho!');
        renderAdminData();
    });
}

function parseOrderDateMs(ord) {
    if (!ord) return Date.now();
    if (typeof ord.createdAtMs === 'number' && !isNaN(ord.createdAtMs)) return ord.createdAtMs;
    const raw = String(ord.createdAt || '').trim();
    if (!raw) return Date.now();
    // Định dạng Việt Nam: "HH:mm:ss DD/MM/YYYY" hoặc "DD/MM/YYYY"
    const dm = raw.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (dm) {
        const day = parseInt(dm[1], 10);
        const month = parseInt(dm[2], 10) - 1;
        const year = parseInt(dm[3], 10);
        const tm = raw.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
        const hh = tm ? parseInt(tm[1], 10) : 12;
        const mm = tm ? parseInt(tm[2], 10) : 0;
        const ss = (tm && tm[3]) ? parseInt(tm[3], 10) : 0;
        const dt = new Date(year, month, day, hh, mm, ss);
        if (!isNaN(dt.getTime())) return dt.getTime();
    }
    const parsed = Date.parse(raw);
    return isNaN(parsed) ? Date.now() : parsed;
}

function formatShortVnd(val) {
    const v = Number(val) || 0;
    if (v >= 1000000) {
        const m = v / 1000000;
        return (m % 1 === 0 ? m.toFixed(0) : m.toFixed(1).replace('.', ',')) + 'tr';
    }
    if (v >= 1000) return Math.round(v / 1000) + 'k';
    return String(v);
}

function formatInventoryValueVnd(val) {
    const v = Number(val) || 0;
    if (v >= 1000000000) {
        return (v / 1000000000).toFixed(2).replace('.', ',') + ' tỷ đ';
    }
    if (v >= 1000000) {
        return (v / 1000000).toFixed(1).replace('.', ',') + ' triệu đ';
    }
    return v.toLocaleString('vi-VN') + 'đ';
}

function getShortCategoryLabel(c) {
    const map = {
        'Tăng đề kháng và Miễn dịch': 'Đề kháng',
        'Bổ não và Tăng cường trí nhớ': 'Bổ não',
        'Tiêu hóa và Sức khỏe đường ruột': 'Tiêu hóa',
        'Năng lượng và Thể lực': 'Năng lượng',
        'Bổ mắt và Sức khỏe thị lực': 'Bổ mắt',
        'Đẹp da, Tóc và Móng': 'Đẹp da',
        'Tim mạch và Tuần hoàn': 'Tim mạch',
        'Xương khớp và Cơ bắp': 'Xương khớp',
        'Ngủ ngon và Giảm căng thẳng': 'Ngủ ngon',
        'Mẹ bầu và Em bé': 'Mẹ & Bé',
        'Thể thao và Kiểm soát cân nặng': 'Thể thao'
    };
    return map[c] || c || 'Khác';
}

function getOrderStatusNorm(ord) {
    return ord.orderStatus || (ord.status === 'Đã thanh toán' ? 'Hoàn tất' : 'Chờ xác nhận');
}

function isOrderRevenueValid(ord) {
    const st = getOrderStatusNorm(ord);
    if (st === 'Đã hủy' || st === 'Đã trả hàng') return false;
    const pay = ord.paymentStatus || (ord.status === 'Đã thanh toán' ? 'Đã thanh toán' : '');
    return st === 'Hoàn tất' || pay === 'Đã thanh toán';
}

function renderSparklineChart(canvasId, prevInstance, labels, data, lineColor, fillColor) {
    if (typeof Chart === 'undefined') return prevInstance;
    const ctx = document.getElementById(canvasId);
    if (!ctx) return prevInstance;
    if (prevInstance) prevInstance.destroy();
    return new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                data,
                borderColor: lineColor,
                backgroundColor: fillColor,
                borderWidth: 2,
                fill: true,
                tension: 0.35,
                pointRadius: data.map((_, i) => (i === data.length - 1 ? 3 : 0)),
                pointBackgroundColor: '#ffffff',
                pointBorderColor: lineColor,
                pointBorderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            scales: {
                x: { display: false },
                y: { display: false, beginAtZero: true }
            }
        }
    });
}

function formatGrowthBadgeHtml(cur, prev, unitLabel) {
    if (prev <= 0 && cur <= 0) return `<span class="text-muted">— Chưa có biến động ${unitLabel}</span>`;
    if (prev <= 0 && cur > 0) return `<span class="text-success">↑ Mới phát sinh so với ${unitLabel}</span>`;
    const pct = Math.round(((cur - prev) / prev) * 100);
    if (pct > 0) return `<span class="text-success">↑ Tăng ${pct}%</span> <span class="text-muted fw-normal">so với ${unitLabel}</span>`;
    if (pct < 0) return `<span class="text-danger">↓ Giảm ${Math.abs(pct)}%</span> <span class="text-muted fw-normal">so với ${unitLabel}</span>`;
    return `<span class="text-secondary">→ Không đổi</span> <span class="text-muted fw-normal">so với ${unitLabel}</span>`;
}

function setRevenueChartPeriod(period, btn) {
    revenueChartPeriod = period;
    document.querySelectorAll('#revenuePeriodTabs .dash-period-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    renderRevenueTimeSeries(orders);
}

function toggleRevenuePrevPeriod() {
    showPrevPeriodLine = !showPrevPeriodLine;
    const btn = document.getElementById('btnTogglePrevPeriod');
    if (btn) btn.classList.toggle('active', showPrevPeriodLine);
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    renderRevenueTimeSeries(orders);
}

function toggleRevenueDataTable() {
    const wrap = document.getElementById('revenueDataTableWrap');
    const caret = document.getElementById('revTableCaret');
    if (!wrap) return;
    const isHidden = wrap.style.display === 'none' || !wrap.style.display;
    wrap.style.display = isHidden ? 'block' : 'none';
    if (caret) caret.className = isHidden ? 'bi bi-caret-down-fill me-1' : 'bi bi-caret-right-fill me-1';
}

function buildRevenueBuckets(orders, period) {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const DAY_MS = 86400000;
    const validOrders = orders.filter(isOrderRevenueValid).map(o => ({ ...o, _ms: parseOrderDateMs(o), _amt: parseInt(o.total) || 0 }));
    const buckets = [];

    if (period === 'day') {
        for (let i = 29; i >= 0; i--) {
            const start = todayStart - i * DAY_MS;
            const end = start + DAY_MS;
            const prevStart = start - 30 * DAY_MS;
            const prevEnd = end - 30 * DAY_MS;
            const dt = new Date(start);
            const dd = String(dt.getDate()).padStart(2, '0');
            const mm = String(dt.getMonth() + 1).padStart(2, '0');
            buckets.push({
                label: `${dd}/${mm}`,
                fullLabel: `${dd}/${mm}/${dt.getFullYear()}`,
                start, end, prevStart, prevEnd
            });
        }
    } else if (period === 'week') {
        for (let i = 11; i >= 0; i--) {
            const end = todayStart + DAY_MS - i * 7 * DAY_MS;
            const start = end - 7 * DAY_MS;
            const prevStart = start - 12 * 7 * DAY_MS;
            const prevEnd = end - 12 * 7 * DAY_MS;
            const sDt = new Date(start);
            const eDt = new Date(end - DAY_MS);
            const fmt = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
            buckets.push({
                label: `T${12 - i}`,
                fullLabel: `${fmt(sDt)} – ${fmt(eDt)}`,
                start, end, prevStart, prevEnd
            });
        }
    } else if (period === 'quarter') {
        const curQ = Math.floor(now.getMonth() / 3);
        for (let i = 3; i >= 0; i--) {
            const targetQIdx = curQ - i;
            const y = now.getFullYear() + Math.floor(targetQIdx / 4);
            const q = ((targetQIdx % 4) + 4) % 4;
            const start = new Date(y, q * 3, 1).getTime();
            const end = new Date(y, q * 3 + 3, 1).getTime();
            const prevStart = new Date(y - 1, q * 3, 1).getTime();
            const prevEnd = new Date(y - 1, q * 3 + 3, 1).getTime();
            buckets.push({
                label: `Q${q + 1}/${String(y).slice(-2)}`,
                fullLabel: `Quý ${q + 1}/${y}`,
                start, end, prevStart, prevEnd
            });
        }
    } else {
        for (let i = 11; i >= 0; i--) {
            const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const start = dt.getTime();
            const end = new Date(dt.getFullYear(), dt.getMonth() + 1, 1).getTime();
            const prevStart = new Date(dt.getFullYear() - 1, dt.getMonth(), 1).getTime();
            const prevEnd = new Date(dt.getFullYear() - 1, dt.getMonth() + 1, 1).getTime();
            const mm = String(dt.getMonth() + 1).padStart(2, '0');
            buckets.push({
                label: `Th${mm}`,
                fullLabel: `Tháng ${mm}/${dt.getFullYear()}`,
                start, end, prevStart, prevEnd
            });
        }
    }

    buckets.forEach(b => {
        b.curVal = 0;
        b.curCount = 0;
        b.prevVal = 0;
        validOrders.forEach(o => {
            if (o._ms >= b.start && o._ms < b.end) {
                b.curVal += o._amt;
                b.curCount += 1;
            }
            if (o._ms >= b.prevStart && o._ms < b.prevEnd) {
                b.prevVal += o._amt;
            }
        });
    });
    return buckets;
}

function renderRevenueTimeSeries(orders) {
    const buckets = buildRevenueBuckets(orders, revenueChartPeriod);
    const totalCur = buckets.reduce((s, b) => s + b.curVal, 0);
    const totalPrev = buckets.reduce((s, b) => s + b.prevVal, 0);
    const totalCount = buckets.reduce((s, b) => s + b.curCount, 0);
    const aov = totalCount > 0 ? Math.round(totalCur / totalCount) : 0;
    let peak = buckets[0] || { curVal: 0, fullLabel: '--' };
    buckets.forEach(b => { if (b.curVal > peak.curVal) peak = b; });

    const captionMap = { day: '30 ngày gần nhất', week: '12 tuần gần nhất', quarter: '4 quý gần nhất', year: '12 tháng gần nhất' };
    const peakLabelMap = { day: 'Ngày cao nhất', week: 'Tuần cao nhất', quarter: 'Quý cao nhất', year: 'Tháng cao nhất' };

    if (document.getElementById('revSummaryTotal')) document.getElementById('revSummaryTotal').textContent = totalCur.toLocaleString('vi-VN') + 'đ';
    if (document.getElementById('revSummaryGrowth')) document.getElementById('revSummaryGrowth').innerHTML = formatGrowthBadgeHtml(totalCur, totalPrev, 'kỳ trước');
    if (document.getElementById('revSummaryOrders')) document.getElementById('revSummaryOrders').textContent = totalCount;
    if (document.getElementById('revSummaryAov')) document.getElementById('revSummaryAov').textContent = aov.toLocaleString('vi-VN') + 'đ';
    if (document.getElementById('revSummaryPeakLabel')) document.getElementById('revSummaryPeakLabel').textContent = peakLabelMap[revenueChartPeriod] || 'Cao nhất';
    if (document.getElementById('revSummaryPeakVal')) document.getElementById('revSummaryPeakVal').textContent = peak.curVal.toLocaleString('vi-VN') + 'đ';
    if (document.getElementById('revSummaryPeakDate')) document.getElementById('revSummaryPeakDate').textContent = peak.curVal > 0 ? peak.fullLabel : 'Chưa phát sinh';
    if (document.getElementById('revPeriodCaption')) document.getElementById('revPeriodCaption').textContent = captionMap[revenueChartPeriod] || '';

    // Bảng dữ liệu chi tiết
    const tbody = document.getElementById('revenueDataTableBody');
    if (tbody) {
        tbody.innerHTML = buckets.slice().reverse().map(b => {
            const diff = b.curVal - b.prevVal;
            const diffCls = diff > 0 ? 'text-success' : (diff < 0 ? 'text-danger' : 'text-muted');
            const diffTxt = diff === 0 ? '0đ' : `${diff > 0 ? '+' : ''}${diff.toLocaleString('vi-VN')}đ`;
            return `
                <tr>
                    <td class="fw-semibold">${b.fullLabel}</td>
                    <td class="text-center">${b.curCount}</td>
                    <td class="text-end fw-bold text-success">${b.curVal.toLocaleString('vi-VN')}đ</td>
                    <td class="text-end text-muted">${b.prevVal.toLocaleString('vi-VN')}đ</td>
                    <td class="text-end fw-semibold ${diffCls}">${diffTxt}</td>
                </tr>
            `;
        }).join('');
    }

    if (typeof Chart === 'undefined') return;
    const canvas = document.getElementById('revenueTimeSeriesChart');
    if (!canvas) return;
    if (chartRevenueSeries) chartRevenueSeries.destroy();

    const ctx2d = canvas.getContext('2d');
    const barGrad = ctx2d.createLinearGradient(0, 0, 0, 260);
    barGrad.addColorStop(0, '#198754');
    barGrad.addColorStop(1, '#0f4c3a');

    const datasets = [
        {
            type: 'bar',
            label: 'Kỳ này',
            data: buckets.map(b => b.curVal),
            backgroundColor: barGrad,
            hoverBackgroundColor: '#0a3629',
            borderRadius: { topLeft: 6, topRight: 6 },
            maxBarThickness: revenueChartPeriod === 'day' ? 22 : 42,
            order: 2
        }
    ];
    if (showPrevPeriodLine) {
        datasets.push({
            type: 'line',
            label: 'Kỳ trước',
            data: buckets.map(b => b.prevVal),
            borderColor: '#94a3b8',
            borderDash: [5, 4],
            borderWidth: 1.8,
            pointRadius: 0,
            pointHoverRadius: 4,
            tension: 0.25,
            fill: false,
            order: 1
        });
    }

    chartRevenueSeries = new Chart(canvas, {
        data: {
            labels: buckets.map(b => b.label),
            datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        title: (items) => buckets[items[0].dataIndex]?.fullLabel || '',
                        label: (ctx) => ` ${ctx.dataset.label}: ${(ctx.parsed.y || 0).toLocaleString('vi-VN')}đ`
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#64748b', font: { size: 11 }, maxRotation: 0, autoSkip: true }
                },
                y: {
                    beginAtZero: true,
                    grid: { color: '#f1f5f9' },
                    ticks: {
                        color: '#64748b',
                        font: { size: 11 },
                        callback: (val) => formatShortVnd(val)
                    }
                }
            }
        }
    });
}

function renderDashboardV2(inventory, orders, users, contacts) {
    const now = Date.now();
    const DAY_MS = 86400000;
    const cut30 = now - 30 * DAY_MS;
    const cut60 = now - 60 * DAY_MS;

    const dashDateEl = document.getElementById('dashDateLabel');
    if (dashDateEl) dashDateEl.textContent = 'Cập nhật lúc ' + new Date().toLocaleString('vi-VN') + ' · Hệ thống quản trị An Tâm Mart';

    // ===== KHỐI 1: KPI 30 NGÀY & SO SÁNH KỲ TRƯỚC =====
    let rev30 = 0, revPrev30 = 0, revAll = 0, doneAll = 0;
    let ord30 = 0, ordPrev30 = 0, cancelledAll = 0;
    let pendingCount = 0, pendingValue = 0;

    const enrichedOrders = orders.map((o, idx) => ({
        ...o,
        origIdx: idx,
        _ms: parseOrderDateMs(o),
        _amt: parseInt(o.total) || 0,
        _st: getOrderStatusNorm(o),
        _validRev: isOrderRevenueValid(o)
    }));

    enrichedOrders.forEach(o => {
        if (o._validRev) {
            revAll += o._amt;
            if (o._ms >= cut30) rev30 += o._amt;
            else if (o._ms >= cut60) revPrev30 += o._amt;
        }
        if (o._st === 'Hoàn tất') doneAll++;
        if (o._st === 'Đã hủy' || o._st === 'Đã trả hàng') cancelledAll++;
        if (o._st === 'Chờ xác nhận') {
            pendingCount++;
            pendingValue += o._amt;
        }
        if (o._ms >= cut30) ord30++;
        else if (o._ms >= cut60) ordPrev30++;
    });

    const setHtml = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };

    setHtml('dashRev30d', `${rev30.toLocaleString('vi-VN')}<u>đ</u>`);
    setText('dashRevAll', `${revAll.toLocaleString('vi-VN')}đ`);
    setText('dashDoneOrdersAll', doneAll);
    setHtml('dashRevGrowth', formatGrowthBadgeHtml(rev30, revPrev30, '30 ngày trước'));

    setText('dashOrders30d', ord30);
    setText('dashOrdersAll', orders.length);
    setText('dashCancelledAll', cancelledAll);
    setHtml('dashOrdersGrowth', formatGrowthBadgeHtml(ord30, ordPrev30, '30 ngày trước'));

    setText('dashPendingCount', pendingCount);
    setText('dashPendingSub', pendingCount > 0 ? `${pendingValue.toLocaleString('vi-VN')}đ đang chờ duyệt` : '0đ chưa duyệt thanh toán');
    setHtml('dashPendingStatusText', pendingCount > 0
        ? '<i class="bi bi-circle-fill me-1 text-warning" style="font-size: 8px;"></i> Cần xác nhận ngay'
        : '<i class="bi bi-check-circle-fill me-1 text-success"></i> Không có đơn tồn đọng');

    const outStockItems = inventory.filter(p => (parseInt(p.stock) || 0) === 0);
    const lowStockItems = inventory.filter(p => {
        const st = parseInt(p.stock) || 0;
        return st > 0 && st <= 10;
    }).sort((a, b) => (parseInt(a.stock) || 0) - (parseInt(b.stock) || 0));
    const unreadContacts = contacts.filter(c => !c.resolved).length;

    setText('dashTotalProducts', inventory.length);
    const outNoteEl = document.getElementById('dashOutOfStockNote');
    if (outNoteEl) {
        outNoteEl.textContent = outStockItems.length > 0
            ? `${outStockItems.length} sản phẩm hết hàng · ${lowStockItems.length} sắp hết`
            : (lowStockItems.length > 0 ? `${lowStockItems.length} sản phẩm sắp hết hàng` : 'Tất cả mặt hàng đang sẵn kho');
        outNoteEl.className = outStockItems.length > 0 ? 'small fw-semibold text-danger mt-1' : 'small fw-semibold text-success mt-1';
    }
    setText('dashTotalUsers', users.length);
    setText('dashUsersSub', `Tài khoản khách hàng · ${unreadContacts} liên hệ chờ phản hồi`);

    // Sparklines 14 ngày gần nhất
    const todayStart = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();
    const spLabels = [];
    const spRevData = [];
    const spOrdData = [];
    for (let i = 13; i >= 0; i--) {
        const s = todayStart - i * DAY_MS;
        const e = s + DAY_MS;
        spLabels.push(String(14 - i));
        let dRev = 0, dOrd = 0;
        enrichedOrders.forEach(o => {
            if (o._ms >= s && o._ms < e) {
                dOrd++;
                if (o._validRev) dRev += o._amt;
            }
        });
        spRevData.push(dRev);
        spOrdData.push(dOrd);
    }
    chartSparkRevenue = renderSparklineChart('sparklineRevenue', chartSparkRevenue, spLabels, spRevData, '#0f4c3a', 'rgba(15, 76, 58, 0.14)');
    chartSparkOrders = renderSparklineChart('sparklineOrders', chartSparkOrders, spLabels, spOrdData, '#198754', 'rgba(25, 135, 84, 0.12)');

    // ===== KHỐI 2: BIỂU ĐỒ DOANH THU THEO KỲ =====
    renderRevenueTimeSeries(orders);

    // ===== KHỐI 3: SẢN PHẨM HẾT HÀNG & SẮP HẾT HÀNG =====
    setText('dashOutStockCount', outStockItems.length);
    const outListEl = document.getElementById('dashOutOfStockList');
    if (outListEl) {
        if (outStockItems.length === 0) {
            outListEl.innerHTML = `<div class="text-center py-4 px-3 rounded-3 bg-light border small text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i> Hiện không có sản phẩm nào hết hàng.</div>`;
        } else {
            outListEl.innerHTML = outStockItems.slice(0, 5).map(p => `
                <div class="dash-stock-row">
                    <div class="d-flex align-items-center gap-2 flex-grow-1 overflow-hidden" style="min-width:0;">
                        <img src="${p.img}" class="dash-stock-thumb" alt="${p.name}">
                        <div class="overflow-hidden" style="min-width:0;">
                            <div class="small fw-bold text-dark text-truncate" title="${p.name}">${p.name}</div>
                            <div class="d-flex align-items-center gap-2 mt-1">
                                <span class="badge bg-light text-secondary border" style="font-size:10.5px;">${getShortCategoryLabel(p.category)}</span>
                                <span class="text-muted text-truncate" style="font-size:11px;">${p.brand || 'Chính hãng'}</span>
                            </div>
                        </div>
                    </div>
                    <div class="d-flex align-items-center gap-2 flex-shrink-0">
                        <span class="badge bg-danger-subtle text-danger border border-danger-subtle fw-bold">HẾT HÀNG</span>
                        <button type="button" class="btn btn-outline-success btn-sm py-1 px-2 fw-semibold text-nowrap" style="font-size:11.5px;" onclick="openRestockModal('${p.id}')">+ Nhập thêm</button>
                    </div>
                </div>
            `).join('');
        }
    }

    setText('dashLowStockBadgeCount', lowStockItems.length);
    const lowListEl = document.getElementById('dashLowStockList');
    if (lowListEl) {
        if (lowStockItems.length === 0) {
            lowListEl.innerHTML = `<div class="text-center py-4 px-3 rounded-3 bg-light border small text-success fw-semibold"><i class="bi bi-check-circle-fill me-1"></i> Toàn bộ sản phẩm đều còn trên 10 hộp trong kho.</div>`;
        } else {
            lowListEl.innerHTML = lowStockItems.slice(0, 5).map(p => {
                const st = parseInt(p.stock) || 0;
                const filled = Math.max(1, Math.min(5, Math.ceil(st / 2)));
                const fillCls = st <= 2 ? 'is-red' : 'is-amber';
                let segHtml = '';
                for (let k = 0; k < 5; k++) {
                    segHtml += `<span class="dash-seg ${k < filled ? fillCls : ''}"></span>`;
                }
                return `
                    <div class="dash-stock-row">
                        <div class="d-flex align-items-center gap-2 flex-grow-1 overflow-hidden" style="min-width:0;">
                            <img src="${p.img}" class="dash-stock-thumb" alt="${p.name}">
                            <div class="overflow-hidden" style="min-width:0;">
                                <div class="small fw-bold text-dark text-truncate" title="${p.name}">${p.name}</div>
                                <div class="d-flex align-items-center gap-2 mt-1">
                                    <span class="badge bg-light text-secondary border" style="font-size:10.5px;">${getShortCategoryLabel(p.category)}</span>
                                    <span class="text-muted text-truncate" style="font-size:11px;">${p.brand || 'Chính hãng'}</span>
                                </div>
                                <div class="dash-seg-bars">${segHtml}</div>
                            </div>
                        </div>
                        <div class="d-flex align-items-center gap-2 flex-shrink-0">
                            <span class="small fw-bold ${st <= 2 ? 'text-danger' : 'text-warning-emphasis'} text-nowrap">Còn ${st}</span>
                            <button type="button" class="btn btn-outline-success btn-sm py-1 px-2 fw-semibold text-nowrap" style="font-size:11.5px;" onclick="openRestockModal('${p.id}')">+ Nhập thêm</button>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    // ===== KHỐI 4A: ĐƠN THEO TRẠNG THÁI (DONUT + BẢNG %) =====
    const statusBuckets = [
        { key: 'Chờ xác nhận', label: 'Chờ xác nhận', color: '#f59e0b', count: 0, urgent: true },
        { key: 'Đang chuẩn bị', label: 'Đang chuẩn bị', color: '#0ea5e9', count: 0 },
        { key: 'Đang giao hàng', label: 'Đang giao hàng', color: '#6366f1', count: 0 },
        { key: 'Hoàn tất', label: 'Hoàn tất', color: '#16a34a', count: 0 },
        { key: 'Đã hủy / Trả hàng', label: 'Đã hủy / Trả hàng', color: '#ef4444', count: 0 }
    ];
    enrichedOrders.forEach(o => {
        if (o._st === 'Chờ xác nhận') statusBuckets[0].count++;
        else if (o._st === 'Đang chuẩn bị') statusBuckets[1].count++;
        else if (o._st === 'Đang giao hàng') statusBuckets[2].count++;
        else if (o._st === 'Hoàn tất') statusBuckets[3].count++;
        else statusBuckets[4].count++;
    });
    const totalOrdCount = orders.length;
    setText('donutTotalOrders', totalOrdCount);

    const legendEl = document.getElementById('orderStatusLegendList');
    if (legendEl) {
        legendEl.innerHTML = statusBuckets.map(sb => {
            const pct = totalOrdCount > 0 ? Math.round((sb.count / totalOrdCount) * 100) : 0;
            const urgentTag = (sb.urgent && sb.count > 0) ? '<span class="badge bg-warning-subtle text-warning-emphasis ms-1" style="font-size:10px;">Cần xử lý</span>' : '';
            return `
                <div class="dash-status-row">
                    <div class="d-flex align-items-center gap-2">
                        <span style="width:9px;height:9px;border-radius:50%;background:${sb.color};display:inline-block;"></span>
                        <span class="text-dark fw-medium">${sb.label}</span>
                        ${urgentTag}
                    </div>
                    <div class="d-flex align-items-center gap-3 text-nowrap">
                        <strong class="text-dark">${sb.count}</strong>
                        <span class="text-muted" style="width:34px;text-align:right;">${pct}%</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    if (typeof Chart !== 'undefined') {
        const donutCanvas = document.getElementById('orderStatusDonutChart');
        if (donutCanvas) {
            if (chartOrderDonut) chartOrderDonut.destroy();
            const hasData = totalOrdCount > 0;
            chartOrderDonut = new Chart(donutCanvas, {
                type: 'doughnut',
                data: {
                    labels: hasData ? statusBuckets.map(s => s.label) : ['Chưa có đơn'],
                    datasets: [{
                        data: hasData ? statusBuckets.map(s => s.count) : [1],
                        backgroundColor: hasData ? statusBuckets.map(s => s.color) : ['#e2e8f0'],
                        borderWidth: 2,
                        borderColor: '#ffffff'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: false,
                    cutout: '68%',
                    plugins: { legend: { display: false } }
                }
            });
        }
    }

    // ===== KHỐI 4B: BÁN CHẠY NHẤT (TOP 5) =====
    const bestEl = document.getElementById('dashBestSellersList');
    if (bestEl) {
        const top5 = inventory.slice().sort((a, b) => (parseInt(b.sold) || 0) - (parseInt(a.sold) || 0)).slice(0, 5);
        const maxSold = Math.max(1, parseInt(top5[0]?.sold) || 1);
        bestEl.innerHTML = top5.map((p, idx) => {
            const sold = parseInt(p.sold) || 0;
            const estRev = sold * (parseInt(p.price) || 0);
            const pct = sold > 0 ? Math.max(8, Math.round((sold / maxSold) * 100)) : 4;
            const rankCls = idx === 0 ? 'rank-1' : (idx === 1 ? 'rank-2' : (idx === 2 ? 'rank-3' : 'rank-other'));
            return `
                <div class="d-flex align-items-center gap-2">
                    <span class="dash-rank-badge ${rankCls}">${idx + 1}</span>
                    <img src="${p.img}" class="dash-stock-thumb" style="width:38px;height:38px;" alt="${p.name}">
                    <div class="flex-grow-1 overflow-hidden" style="min-width:0;">
                        <div class="d-flex align-items-center gap-2 mb-1">
                            <span class="small fw-bold text-dark text-truncate" title="${p.name}">${p.name}</span>
                            <span class="badge bg-light text-secondary border flex-shrink-0" style="font-size:10px;">${getShortCategoryLabel(p.category)}</span>
                        </div>
                        <div class="progress" style="height: 6px; background: #eef2f7;">
                            <div class="progress-bar" style="width: ${pct}%; background: linear-gradient(90deg, #0f4c3a, #198754); border-radius: 99px;"></div>
                        </div>
                    </div>
                    <div class="text-end flex-shrink-0" style="min-width: 78px;">
                        <div class="small fw-bold text-dark">${sold} đã bán</div>
                        <div class="text-muted" style="font-size: 11px;">${estRev.toLocaleString('vi-VN')}đ</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    // ===== KHỐI 5: TỒN KHO NHIỀU NHẤT (TOP 10 HAI CỘT + GIÁ TRỊ HÀNG TỒN) =====
    let totalInvUnits = 0;
    let totalInvValue = 0;
    let unsoldCount = 0;
    inventory.forEach(p => {
        const st = parseInt(p.stock) || 0;
        const pr = parseInt(p.price) || 0;
        const sd = parseInt(p.sold) || 0;
        totalInvUnits += st;
        totalInvValue += st * pr;
        if (sd === 0) unsoldCount++;
    });
    setText('invSumTotalUnits', totalInvUnits.toLocaleString('vi-VN'));
    setText('invSumTotalValue', formatInventoryValueVnd(totalInvValue));
    setText('invSumUnsold', `${unsoldCount} / ${inventory.length} món`);

    const highStockGrid = document.getElementById('dashHighStockGrid');
    if (highStockGrid) {
        const top10Stock = inventory.slice().sort((a, b) => (parseInt(b.stock) || 0) - (parseInt(a.stock) || 0)).slice(0, 10);
        const maxTotal = Math.max(1, ...top10Stock.map(p => (parseInt(p.stock) || 0) + (parseInt(p.sold) || 0)));
        const leftCol = top10Stock.slice(0, 5);
        const rightCol = top10Stock.slice(5, 10);
        const renderStockCol = (items, offset) => items.map((p, i) => {
            const st = parseInt(p.stock) || 0;
            const sd = parseInt(p.sold) || 0;
            const val = st * (parseInt(p.price) || 0);
            const stPct = Math.round((st / maxTotal) * 100);
            const sdPct = Math.round((sd / maxTotal) * 100);
            const subTag = sd === 0
                ? '<span class="badge bg-warning-subtle text-warning-emphasis" style="font-size:10px;">Chưa có lượt bán</span>'
                : `<span class="text-muted" style="font-size:11px;">Đã bán ${sd} hộp · ${getShortCategoryLabel(p.category)}</span>`;
            return `
                <div class="d-flex align-items-center gap-2 py-2 border-bottom" title="${p.name} — Giá bán: ${(parseInt(p.price) || 0).toLocaleString('vi-VN')}đ · Tồn ${st} (${val.toLocaleString('vi-VN')}đ)">
                    <span class="text-muted fw-bold small" style="width:18px;text-align:center;">${offset + i + 1}</span>
                    <img src="${p.img}" class="dash-stock-thumb" style="width:38px;height:38px;" alt="${p.name}">
                    <div class="flex-grow-1 overflow-hidden" style="min-width:0;">
                        <div class="small fw-semibold text-dark text-truncate">${p.name}</div>
                        <div class="dash-dual-bar my-1">
                            <div class="dash-dual-stock" style="width: ${stPct}%;"></div>
                            <div class="dash-dual-sold" style="width: ${sdPct}%;"></div>
                        </div>
                        <div>${subTag}</div>
                    </div>
                    <div class="text-end flex-shrink-0" style="min-width: 78px;">
                        <div class="small fw-bold text-dark">${st}</div>
                        <div class="text-muted" style="font-size: 11px;">${val.toLocaleString('vi-VN')}đ</div>
                    </div>
                </div>
            `;
        }).join('');

        highStockGrid.innerHTML = `
            <div class="col-lg-6">${renderStockCol(leftCol, 0)}</div>
            <div class="col-lg-6">${renderStockCol(rightCol, 5)}</div>
        `;

        const unsoldTopCount = top10Stock.filter(p => (parseInt(p.sold) || 0) === 0).length;
        const insightBar = document.getElementById('dashUnsoldInsightBar');
        const insightText = document.getElementById('dashUnsoldInsightText');
        if (insightBar && insightText) {
            if (unsoldTopCount > 0) {
                insightBar.style.display = 'flex';
                insightText.innerHTML = `<i class="bi bi-lightbulb-fill me-1"></i> <strong>${unsoldTopCount} sản phẩm</strong> tồn kho cao nhất hiện chưa có lượt bán nào. Nên đẩy khuyến mãi hoặc gắn nổi bật trang chủ.`;
            } else {
                insightBar.style.display = 'none';
            }
        }
    }

    // ===== KHỐI 6: ĐƠN HÀNG GẦN ĐÂY (FULL-WIDTH 5 CỘT) =====
    const recentEl = document.getElementById('dashRecentOrdersBody');
    if (recentEl) {
        const recent = enrichedOrders.slice(-6).reverse();
        if (recent.length === 0) {
            recentEl.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">Chưa có đơn hàng nào được tạo. Bạn có thể nhấn <strong>Nạp dữ liệu mẫu</strong> ở góc trên để xem đầy đủ biểu đồ.</td></tr>';
        } else {
            recentEl.innerHTML = recent.map(ord => {
                const code = ord.orderCode ? '#' + ord.orderCode : '#DH0' + (ord.origIdx + 1);
                let badgeCls = 'bg-warning-subtle text-warning-emphasis border border-warning-subtle';
                if (ord._st === 'Đang chuẩn bị') badgeCls = 'bg-info-subtle text-info-emphasis border border-info-subtle';
                else if (ord._st === 'Đang giao hàng') badgeCls = 'bg-primary-subtle text-primary border border-primary-subtle';
                else if (ord._st === 'Hoàn tất') badgeCls = 'bg-success-subtle text-success border border-success-subtle';
                else if (ord._st === 'Đã hủy') badgeCls = 'bg-danger-subtle text-danger border border-danger-subtle';
                else if (ord._st === 'Đã trả hàng') badgeCls = 'bg-secondary-subtle text-secondary border border-secondary-subtle';
                const dateDisp = new Date(ord._ms).toLocaleDateString('vi-VN');
                return `
                    <tr>
                        <td><button type="button" class="btn btn-link p-0 fw-bold text-success text-decoration-none" onclick="openOrderDetailModal(${ord.origIdx})">${code}</button></td>
                        <td class="fw-semibold text-dark">${ord.customerName || 'Khách hàng'}</td>
                        <td class="text-muted">${dateDisp}</td>
                        <td class="text-end fw-bold text-dark text-nowrap">${ord._amt.toLocaleString('vi-VN')}đ</td>
                        <td class="text-end"><span class="badge rounded-pill px-3 py-1 ${badgeCls}">${ord._st}</span></td>
                    </tr>
                `;
            }).join('');
        }
    }
}

function seedDemoOrdersForDashboard() {
    openConfirmModal('Nạp bộ dữ liệu đơn hàng mẫu 60 ngày gần nhất để xem đầy đủ biểu đồ doanh thu, sparkline và cảnh báo kho?', function() {
        const inventory = initInventoryCommon();
        let orders = JSON.parse(localStorage.getItem('ordersList')) || [];
        let users = JSON.parse(localStorage.getItem('usersList')) || [];

        const sampleCustomers = [
            { username: 'Nguyễn Minh Khôi', email: 'minhkhoi.demo@gmail.com', phone: '0912345601', address: '12 Nguyễn Thiện Thành, TP. Trà Vinh' },
            { username: 'Trần Thị Kim Chi', email: 'kimchi.demo@gmail.com', phone: '0912345602', address: '45 Đồng Khởi, TP. Trà Vinh' },
            { username: 'Lê Hoàng Phúc', email: 'hoangphuc.demo@gmail.com', phone: '0912345603', address: '88 Phạm Ngũ Lão, TP. Trà Vinh' },
            { username: 'Phạm Ngọc Lan', email: 'ngoclan.demo@gmail.com', phone: '0912345604', address: '21 Lý Tự Trọng, TP. Trà Vinh' },
            { username: 'Võ Tuấn Tú', email: 'tuantu.demo@gmail.com', phone: '0912345605', address: '103 Nguyễn Đáng, TP. Trà Vinh' },
            { username: 'Đặng Gia Hân', email: 'giahan.demo@gmail.com', phone: '0912345606', address: '67 Lê Lợi, TP. Trà Vinh' }
        ];
        sampleCustomers.forEach(sc => {
            if (!users.some(u => (u.email || '').toLowerCase() === sc.email)) {
                users.push({ username: sc.username, email: sc.email, password: 'DemoUser@123', provider: 'Trực tiếp' });
            }
        });
        localStorage.setItem('usersList', JSON.stringify(users));

        const now = Date.now();
        const DAY_MS = 86400000;
        const dayOffsets = [56, 53, 50, 48, 45, 42, 39, 36, 33, 31, 28, 27, 25, 24, 22, 20, 19, 17, 15, 14, 12, 11, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
        const baseNum = orders.length + 1;

        dayOffsets.forEach((dOff, i) => {
            const prod1 = inventory[(i * 3) % inventory.length];
            const prod2 = inventory[(i * 5 + 7) % inventory.length];
            const qty1 = (i % 3) + 1;
            const items = [{ id: prod1.id, name: prod1.name, price: prod1.price, qty: qty1, img: prod1.img }];
            if (i % 2 === 0 && prod2 && prod2.id !== prod1.id) {
                items.push({ id: prod2.id, name: prod2.name, price: prod2.price, qty: 1, img: prod2.img });
            }
            const total = items.reduce((s, it) => s + (parseInt(it.price) || 0) * it.qty, 0);
            const cust = sampleCustomers[i % sampleCustomers.length];
            const dtMs = now - dOff * DAY_MS - ((i % 7) * 3600000);
            const dt = new Date(dtMs);
            let orderStatus = 'Hoàn tất';
            let paymentStatus = 'Đã thanh toán';
            if (dOff === 0 || dOff === 1) { orderStatus = 'Chờ xác nhận'; paymentStatus = i % 2 === 0 ? 'Chờ xác nhận CK' : 'Chưa thanh toán'; }
            else if (dOff === 2) { orderStatus = 'Đang chuẩn bị'; paymentStatus = 'Đã thanh toán'; }
            else if (dOff === 3) { orderStatus = 'Đang giao hàng'; paymentStatus = 'Đã thanh toán'; }
            else if (i === 4 || i === 16) { orderStatus = 'Đã hủy'; paymentStatus = 'Đã hủy'; }

            if (orderStatus !== 'Đã hủy') {
                items.forEach(it => {
                    const pIdx = inventory.findIndex(p => p.id === it.id);
                    if (pIdx !== -1) inventory[pIdx].sold = (parseInt(inventory[pIdx].sold) || 0) + it.qty;
                });
            }

            const codeNum = String(baseNum + i).padStart(4, '0');
            orders.push({
                orderCode: `AT-${codeNum}`,
                customerName: cust.username,
                email: cust.email,
                userEmail: cust.email,
                phone: cust.phone,
                address: cust.address,
                productName: items.map(it => `${it.name} (x${it.qty})`).join(', '),
                items,
                total,
                paymentMethod: i % 3 === 0 ? 'Thanh toán khi nhận hàng (COD)' : 'Chuyển khoản ngân hàng (VietQR)',
                paymentStatus,
                orderStatus,
                status: orderStatus,
                createdAt: dt.toLocaleString('vi-VN'),
                createdAtMs: dtMs
            });
        });

        // Đảm bảo có vài sản phẩm hết hàng & sắp hết hàng để mục cảnh báo kho hiển thị trực quan
        if (inventory.filter(p => (parseInt(p.stock) || 0) === 0).length === 0 && inventory.length >= 10) {
            inventory[inventory.length - 1].stock = 0;
            inventory[inventory.length - 2].stock = 0;
        }
        if (inventory.filter(p => (parseInt(p.stock) || 0) > 0 && (parseInt(p.stock) || 0) <= 10).length === 0 && inventory.length >= 15) {
            inventory[inventory.length - 3].stock = 1;
            inventory[inventory.length - 4].stock = 2;
            inventory[inventory.length - 5].stock = 4;
            inventory[inventory.length - 6].stock = 5;
        }

        localStorage.setItem('inventoryProducts', JSON.stringify(inventory));
        localStorage.setItem('ordersList', JSON.stringify(orders));
        showToast(`Đã nạp ${dayOffsets.length} đơn hàng mẫu trải đều 60 ngày gần nhất!`);
        renderAdminData();
    });
}

function exportAdminOverviewCsv() {
    const inventory = initInventoryCommon();
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    const lines = [
        ['Ma Don', 'Ngay Tao', 'Khach Hang', 'SDT', 'Tong Tien', 'Phuong Thuc', 'Thanh Toan', 'Trang Thai Don'].join(',')
    ];
    orders.forEach((o, i) => {
        const code = o.orderCode ? '#' + o.orderCode : '#DH0' + (i + 1);
        const row = [
            code,
            o.createdAt || '',
            o.customerName || '',
            o.phone || '',
            parseInt(o.total) || 0,
            o.paymentMethod || '',
            o.paymentStatus || '',
            o.orderStatus || o.status || ''
        ].map(v => '"' + String(v).replace(/"/g, '""') + '"');
        lines.push(row.join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bao-cao-antammart-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Đã xuất báo cáo CSV (${orders.length} đơn hàng, ${inventory.length} sản phẩm).`);
}

function renderAdminData() {
    let inventory = initInventoryCommon();
    let orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    let users = JSON.parse(localStorage.getItem('usersList')) || [];

    // ===== 1. KHO HÀNG (TÓM TẮT NHANH + LỌC + PHÂN TRANG + CHỌN HÀNG LOẠT) =====
    let invTbody = document.getElementById('inventoryTableBody');
    invTbody.innerHTML = '';
    let totalStock = 0, totalSold = 0, inStockCnt = 0, lowStockOnlyCnt = 0, outStockCnt = 0;
    inventory.forEach(item => {
        const st = parseInt(item.stock) || 0;
        totalStock += st;
        totalSold += parseInt(item.sold) || 0;
        if (st > 10) inStockCnt++;
        else if (st > 0) lowStockOnlyCnt++;
        else outStockCnt++;
    });
    if (document.getElementById('prodSumTotal')) document.getElementById('prodSumTotal').textContent = inventory.length;
    if (document.getElementById('prodSumInStock')) document.getElementById('prodSumInStock').textContent = inStockCnt;
    if (document.getElementById('prodSumLowStock')) document.getElementById('prodSumLowStock').textContent = lowStockOnlyCnt;
    if (document.getElementById('prodSumOutStock')) document.getElementById('prodSumOutStock').textContent = outStockCnt;

    const prodSearchKw = normalizeSearchText(document.getElementById('adminProdSearch')?.value || '');
    const prodCatVal = document.getElementById('adminProdCatFilter')?.value || 'all';
    const prodSortVal = document.getElementById('adminProdSort')?.value || 'default';
    const visibleInventory = inventory.filter(item => {
        const st = parseInt(item.stock) || 0;
        if (adminProdStockFilter === 'in' && st <= 10) return false;
        if (adminProdStockFilter === 'low' && (st <= 0 || st > 10)) return false;
        if (adminProdStockFilter === 'out' && st > 0) return false;
        if (prodCatVal !== 'all' && item.category !== prodCatVal) return false;
        if (prodSortVal === 'low-stock' && st > 10) return false;
        if (prodSearchKw) {
            const hay = normalizeSearchText(`${item.id || ''} ${item.name || ''} ${item.brand || ''} ${item.origin || ''} ${item.category || ''}`);
            if (!hay.includes(prodSearchKw)) return false;
        }
        return true;
    });
    if (prodSortVal === 'sold-desc') visibleInventory.sort((a, b) => (parseInt(b.sold) || 0) - (parseInt(a.sold) || 0));
    else if (prodSortVal === 'sold-asc') visibleInventory.sort((a, b) => (parseInt(a.sold) || 0) - (parseInt(b.sold) || 0));
    else if (prodSortVal === 'stock-asc' || prodSortVal === 'low-stock') visibleInventory.sort((a, b) => (parseInt(a.stock) || 0) - (parseInt(b.stock) || 0));
    else if (prodSortVal === 'stock-desc') visibleInventory.sort((a, b) => (parseInt(b.stock) || 0) - (parseInt(a.stock) || 0));
    else if (prodSortVal === 'price-desc') visibleInventory.sort((a, b) => (parseInt(b.price) || 0) - (parseInt(a.price) || 0));
    else if (prodSortVal === 'price-asc') visibleInventory.sort((a, b) => (parseInt(a.price) || 0) - (parseInt(b.price) || 0));
    const prodCountEl = document.getElementById('adminProdCountLabel');
    if (prodCountEl) prodCountEl.textContent = `${visibleInventory.length} / ${inventory.length} SKU`;

    const pageSize = parseInt(document.getElementById('adminProdPageSize')?.value) || 20;
    const totalPages = Math.max(1, Math.ceil(visibleInventory.length / pageSize));
    if (adminProdPage > totalPages) adminProdPage = totalPages;
    if (adminProdPage < 1) adminProdPage = 1;
    const startIdx = (adminProdPage - 1) * pageSize;
    const pageItems = visibleInventory.slice(startIdx, startIdx + pageSize);

    const rangeLabel = document.getElementById('prodPageRangeLabel');
    if (rangeLabel) {
        rangeLabel.textContent = visibleInventory.length === 0
            ? 'Không có sản phẩm'
            : `· Đang xem ${startIdx + 1}–${Math.min(startIdx + pageItems.length, visibleInventory.length)} trên ${visibleInventory.length}`;
    }
    const pagEl = document.getElementById('prodPaginationBtns');
    if (pagEl) {
        let btns = `<button type="button" class="btn btn-outline-secondary btn-sm" ${adminProdPage <= 1 ? 'disabled' : ''} onclick="adminProdPage=${adminProdPage - 1}; renderAdminData()">&lsaquo;</button>`;
        for (let p = 1; p <= totalPages; p++) {
            if (totalPages > 7 && p !== 1 && p !== totalPages && Math.abs(p - adminProdPage) > 1) {
                if (p === 2 || p === totalPages - 1) btns += `<span class="px-1 text-muted small">…</span>`;
                continue;
            }
            btns += `<button type="button" class="btn btn-sm ${p === adminProdPage ? 'btn-success' : 'btn-outline-secondary'}" onclick="adminProdPage=${p}; renderAdminData()">${p}</button>`;
        }
        btns += `<button type="button" class="btn btn-outline-secondary btn-sm" ${adminProdPage >= totalPages ? 'disabled' : ''} onclick="adminProdPage=${adminProdPage + 1}; renderAdminData()">&rsaquo;</button>`;
        pagEl.innerHTML = btns;
    }

    if (pageItems.length === 0) {
        invTbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4 small">Không có sản phẩm nào phù hợp với bộ lọc hiện tại.</td></tr>`;
    } else {
        pageItems.forEach(item => {
            const ratingInfo = typeof getProductRatingSummary === 'function' ? getProductRatingSummary(item.id) : { count: 0, avg: 0 };
            const checked = selectedProdIds.has(item.id) ? 'checked' : '';
            const st = parseInt(item.stock) || 0;
            const stockPill = st > 10
                ? `<span class="admin-status-pill is-success">Còn hàng</span>`
                : (st > 0
                    ? `<span class="admin-status-pill is-warning">Sắp hết</span>`
                    : `<span class="admin-status-pill is-danger">Hết hàng</span>`);
            const shortCat = getShortCategoryLabel(item.category);

            invTbody.innerHTML += `
                <tr>
                    <td><input type="checkbox" class="form-check-input prod-row-check" value="${item.id}" ${checked} onchange="toggleProductSelect('${item.id}', this.checked)"></td>
                    <td>
                        <div class="admin-prod-cell">
                            <img src="${item.img}" class="admin-prod-thumb" alt="${item.name}">
                            <div class="admin-prod-info">
                                <div class="admin-prod-name" title="${item.name}">${item.name}</div>
                                <div class="admin-prod-meta">
                                    <span class="admin-sku-tag">${item.id}</span>
                                    <span>${item.brand || 'Chính hãng'}</span>
                                    ${item.discountPercent ? `<span class="text-danger fw-semibold">-${item.discountPercent}%</span>` : ''}
                                </div>
                            </div>
                        </div>
                    </td>
                    <td><span class="admin-cat-pill" title="${item.category || ''}">${shortCat}</span></td>
                    <td class="fw-bold text-success text-end text-nowrap" style="font-variant-numeric: tabular-nums;">${(parseInt(item.price) || 0).toLocaleString('vi-VN')}<u>đ</u></td>
                    <td class="text-center text-nowrap">
                        <div class="fw-bold text-dark lh-sm">${st}</div>
                        <div class="mt-1">${stockPill}</div>
                    </td>
                    <td class="text-center text-nowrap">
                        <div class="fw-bold text-primary lh-sm">${item.sold || 0}</div>
                        <div class="text-muted mt-1" style="font-size: 11px;">${ratingInfo.count > 0 ? `<span class="text-warning">&#9733;</span> ${ratingInfo.avg} (${ratingInfo.count})` : 'Chưa ĐG'}</div>
                    </td>
                    <td class="text-end text-nowrap">
                        <div class="admin-action-group">
                            <a href="chitiet.html?id=${encodeURIComponent(item.id)}" target="_blank" class="btn btn-outline-secondary admin-icon-btn" title="Xem trên cửa hàng"><i class="bi bi-box-arrow-up-right"></i></a>
                            <button class="btn btn-outline-primary admin-icon-btn" onclick="openEditModal('${item.id}')" title="Sửa thông tin"><i class="bi bi-pencil-square"></i></button>
                            <button class="btn btn-outline-success admin-icon-btn" onclick="openRestockModal('${item.id}')" title="Nhập thêm kho"><i class="bi bi-plus-circle"></i></button>
                            <button class="btn btn-outline-danger admin-icon-btn" onclick="deleteProduct('${item.id}')" title="Xóa sản phẩm"><i class="bi bi-trash"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        });
    }
    const selectAllEl = document.getElementById('selectAllProdsCheck');
    if (selectAllEl) selectAllEl.checked = pageItems.length > 0 && pageItems.every(p => selectedProdIds.has(p.id));
    updateBulkActionBar();

    // ===== 2. ĐƠN HÀNG & DOANH THU =====
    let ordTbody = document.getElementById('orderTableBody');
    ordTbody.innerHTML = '';
    let revenue = 0, pending = 0, packing = 0, shipping = 0, done = 0, closed = 0;
    const searchKw = normalizeSearchText(document.getElementById('adminOrderSearch')?.value || '');
    const payFilterVal = document.getElementById('adminOrderPayFilter')?.value || 'all';

    const decoratedOrders = orders.map((ord, i) => ({ ...ord, origIdx: i, code: ord.orderCode ? '#' + ord.orderCode : '#DH0' + (i + 1) }));

    decoratedOrders.forEach(ord => {
        const isCod = (ord.paymentMethod || '').includes('COD');
        const payStatus = ord.paymentStatus || (ord.status === 'Đã thanh toán' ? 'Đã thanh toán' : (isCod ? 'Chưa thanh toán' : 'Chờ xác nhận CK'));
        const ordStatus = ord.orderStatus || (ord.status === 'Đã thanh toán' ? 'Hoàn tất' : 'Chờ xác nhận');
        const isClosed = ordStatus === 'Đã hủy' || ordStatus === 'Đã trả hàng';

        if (payStatus === 'Đã thanh toán' && !isClosed) revenue += (parseInt(ord.total) || 0);
        if (ordStatus === 'Chờ xác nhận') pending++;
        else if (ordStatus === 'Đang chuẩn bị') packing++;
        else if (ordStatus === 'Đang giao hàng') shipping++;
        else if (ordStatus === 'Hoàn tất') done++;
        else closed++;
    });

    if (document.getElementById('cntAll')) document.getElementById('cntAll').textContent = orders.length;
    if (document.getElementById('cntPending')) document.getElementById('cntPending').textContent = pending;
    if (document.getElementById('cntPacking')) document.getElementById('cntPacking').textContent = packing;
    if (document.getElementById('cntShipping')) document.getElementById('cntShipping').textContent = shipping;
    if (document.getElementById('cntDone')) document.getElementById('cntDone').textContent = done;
    if (document.getElementById('cntClosed')) document.getElementById('cntClosed').textContent = closed;
    const sidePendingEl = document.getElementById('sidebarPendingBadge');
    if (sidePendingEl) {
        sidePendingEl.textContent = pending;
        sidePendingEl.style.display = pending > 0 ? 'inline-block' : 'none';
    }

    const visibleOrders = decoratedOrders.slice().reverse().filter(ord => {
        const ordStatus = ord.orderStatus || (ord.status === 'Đã thanh toán' ? 'Hoàn tất' : 'Chờ xác nhận');
        const isCod = (ord.paymentMethod || '').includes('COD');
        if (payFilterVal === 'COD' && !isCod) return false;
        if (payFilterVal === 'BANK' && isCod) return false;
        if (adminOrderFilter !== 'all') {
            if (adminOrderFilter === 'closed') {
                if (ordStatus !== 'Đã hủy' && ordStatus !== 'Đã trả hàng') return false;
            } else if (ordStatus !== adminOrderFilter) {
                return false;
            }
        }
        if (searchKw) {
            const haystack = normalizeSearchText(`${ord.code} ${ord.customerName || ''} ${ord.phone || ''} ${ord.trackingCode || ''}`);
            if (!haystack.includes(searchKw)) return false;
        }
        return true;
    });

    const filteredOrdRev = visibleOrders.reduce((s, o) => s + (parseInt(o.total) || 0), 0);
    const filteredCodCnt = visibleOrders.filter(o => (o.paymentMethod || '').includes('COD')).length;
    if (document.getElementById('ordFilterCount')) document.getElementById('ordFilterCount').textContent = visibleOrders.length;
    if (document.getElementById('ordFilterRevenue')) document.getElementById('ordFilterRevenue').textContent = filteredOrdRev.toLocaleString('vi-VN') + 'đ';
    if (document.getElementById('ordFilterCod')) document.getElementById('ordFilterCod').textContent = filteredCodCnt;
    if (document.getElementById('ordFilterBank')) document.getElementById('ordFilterBank').textContent = visibleOrders.length - filteredCodCnt;

    if (visibleOrders.length === 0) {
        ordTbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4 small">Không có đơn hàng nào phù hợp với bộ lọc hiện tại.</td></tr>`;
    }

    visibleOrders.forEach(ord => {
        const i = ord.origIdx;
        const isCod = (ord.paymentMethod || '').includes('COD');
        const payStatus = ord.paymentStatus || (ord.status === 'Đã thanh toán' ? 'Đã thanh toán' : (isCod ? 'Chưa thanh toán' : 'Chờ xác nhận CK'));
        const ordStatus = ord.orderStatus || (ord.status === 'Đã thanh toán' ? 'Hoàn tất' : 'Chờ xác nhận');
        const methodShort = isCod ? 'COD' : 'CK';

        let payShortLabel = payStatus;
        let payChipCls = 'is-wait';
        if (payStatus === 'Đã thanh toán') { payShortLabel = 'Đã TT'; payChipCls = 'is-paid'; }
        else if (payStatus === 'Đã hoàn tiền') { payShortLabel = 'Hoàn tiền'; payChipCls = 'is-muted'; }
        else if (payStatus === 'Đã hủy') { payShortLabel = 'Đã hủy'; payChipCls = 'is-muted'; }
        else if (payStatus.includes('đối soát') || payStatus.includes('Chờ')) { payShortLabel = 'Chờ duyệt'; payChipCls = 'is-wait'; }
        else if (payStatus === 'Chưa thanh toán') { payShortLabel = 'Chưa TT'; payChipCls = 'is-wait'; }

        let ordBadgeCls = 'is-warning';
        let ordShortLabel = ordStatus;
        if (ordStatus === 'Đang chuẩn bị') ordBadgeCls = 'is-info';
        else if (ordStatus === 'Đang giao hàng') { ordBadgeCls = 'is-primary'; ordShortLabel = 'Đang giao'; }
        else if (ordStatus === 'Hoàn tất') ordBadgeCls = 'is-success';
        else if (ordStatus === 'Đã hủy') ordBadgeCls = 'is-danger';
        else if (ordStatus === 'Đã trả hàng') ordBadgeCls = 'is-muted';

        let primaryAction = '';
        if (ordStatus === 'Chờ xác nhận') {
            primaryAction = isCod
                ? `<button class="btn btn-success admin-flow-btn" onclick="updateOrderFlow(${i}, 'approve_cod')" title="Duyệt đơn COD"><i class="bi bi-check2-circle"></i> Duyệt</button>`
                : `<button class="btn btn-success admin-flow-btn" onclick="updateOrderFlow(${i}, 'approve_bank')" title="Xác nhận tiền về và duyệt đơn"><i class="bi bi-check2-circle"></i> Duyệt</button>`;
        } else if (ordStatus === 'Đang chuẩn bị') {
            primaryAction = `<button class="btn btn-primary admin-flow-btn" onclick="openShipOrderModal(${i})" title="Bàn giao đơn vị vận chuyển"><i class="bi bi-truck"></i> Giao</button>`;
        } else if (ordStatus === 'Đang giao hàng') {
            primaryAction = `<button class="btn btn-success admin-flow-btn" onclick="updateOrderFlow(${i}, 'complete')" title="Xác nhận đã giao thành công"><i class="bi bi-box-seam"></i> Hoàn tất</button>`;
        }

        const contactHtml = `
            <div class="fw-semibold text-dark text-truncate" style="max-width: 155px;" title="${ord.customerName || 'Khách hàng'}">${ord.customerName || 'Khách hàng'}</div>
            ${ord.phone ? `<div class="text-muted" style="font-size: 11.5px;">${ord.phone}</div>` : ''}
            ${ord.trackingCode ? `<div class="text-success fw-semibold" style="font-size: 11px;"><i class="bi bi-truck me-1"></i>${ord.trackingCode}</div>` : ''}
        `;

        let prodSummaryHtml = '';
        if (Array.isArray(ord.items) && ord.items.length > 0) {
            const first = ord.items[0];
            const totalBox = ord.items.reduce((s, it) => s + (parseInt(it.qty) || 1), 0);
            const moreCount = ord.items.length - 1;
            prodSummaryHtml = `
                <div class="admin-order-prod" style="max-width: 240px;" title="${ord.productName || ''}">${first.name} <span class="text-muted fw-normal">(x${first.qty || 1})</span></div>
                ${moreCount > 0 ? `<div class="text-success fw-semibold mt-1" style="font-size: 11px;">+ ${moreCount} SP khác (tổng ${totalBox} hộp)</div>` : ''}
            `;
        } else {
            prodSummaryHtml = `<div class="admin-order-prod" style="max-width: 240px;" title="${ord.productName || ''}">${ord.productName || ''}</div>`;
        }

        ordTbody.innerHTML += `
            <tr>
                <td class="text-nowrap">
                    <button type="button" class="btn btn-link p-0 fw-bold text-success text-decoration-none" style="font-size: 0.85rem;" onclick="openOrderDetailModal(${i})">${ord.code}</button>
                    <div class="text-muted" style="font-size: 11px;">${ord.createdAt || ''}</div>
                </td>
                <td>${contactHtml}</td>
                <td>${prodSummaryHtml}</td>
                <td class="text-end text-nowrap">
                    <div class="fw-bold text-danger" style="font-variant-numeric: tabular-nums;">${(parseInt(ord.total) || 0).toLocaleString('vi-VN')}<u>đ</u></div>
                    <span class="admin-pay-chip ${payChipCls}" title="${payStatus} · ${ord.paymentMethod || methodShort}">${payShortLabel} · ${methodShort}</span>
                </td>
                <td class="text-center text-nowrap">
                    <span class="admin-status-pill ${ordBadgeCls}" title="${ordStatus}">${ordShortLabel}</span>
                </td>
                <td class="text-end text-nowrap">
                    <div class="admin-action-group">
                        ${primaryAction}
                        <button class="btn btn-outline-secondary admin-icon-btn" onclick="openOrderDetailModal(${i})" title="Xem chi tiết đơn"><i class="bi bi-eye"></i></button>
                        <button class="btn btn-outline-dark admin-icon-btn" onclick="printOrderInvoice(${i})" title="In phiếu giao hàng"><i class="bi bi-printer"></i></button>
                    </div>
                </td>
            </tr>
        `;
    });

    // ===== 3. KHÁCH HÀNG ĐĂNG KÝ =====
    let usrTbody = document.getElementById('usersTableBody');
    usrTbody.innerHTML = '';
    const userStatsMap = {};
    orders.forEach(ord => {
        const ordStatus = ord.orderStatus || ord.status || '';
        if (ordStatus === 'Đã hủy' || ordStatus === 'Đã trả hàng') return;
        const em = (ord.userEmail || ord.email || '').trim().toLowerCase();
        if (!em) return;
        if (!userStatsMap[em]) userStatsMap[em] = { count: 0, spent: 0 };
        userStatsMap[em].count += 1;
        userStatsMap[em].spent += (parseInt(ord.total) || 0);
    });
    const allDecoratedUsers = users.map((u, idx) => {
        const st = userStatsMap[(u.email || '').trim().toLowerCase()] || { count: 0, spent: 0 };
        return { ...u, origIdx: idx, orderCount: st.count, totalSpent: st.spent };
    });
    if (document.getElementById('userSumTotal')) document.getElementById('userSumTotal').textContent = allDecoratedUsers.length;
    if (document.getElementById('userSumBuyers')) document.getElementById('userSumBuyers').textContent = allDecoratedUsers.filter(u => u.orderCount > 0).length;
    if (document.getElementById('userSumNoOrder')) document.getElementById('userSumNoOrder').textContent = allDecoratedUsers.filter(u => u.orderCount === 0).length;
    if (document.getElementById('userSumRevenue')) document.getElementById('userSumRevenue').textContent = allDecoratedUsers.reduce((s, u) => s + u.totalSpent, 0).toLocaleString('vi-VN') + 'đ';

    const userSearchKw = normalizeSearchText(document.getElementById('adminUserSearch')?.value || '');
    const userSortVal = document.getElementById('adminUserSort')?.value || 'default';
    let decoratedUsers = allDecoratedUsers.filter(u => {
        if (userSortVal === 'no-orders' && u.orderCount > 0) return false;
        if (userSearchKw) {
            const hay = normalizeSearchText(`${u.username || ''} ${u.email || ''}`);
            if (!hay.includes(userSearchKw)) return false;
        }
        return true;
    });
    if (userSortVal === 'orders-desc') decoratedUsers.sort((a, b) => b.orderCount - a.orderCount || b.totalSpent - a.totalSpent);
    else if (userSortVal === 'spent-desc') decoratedUsers.sort((a, b) => b.totalSpent - a.totalSpent || b.orderCount - a.orderCount);

    if (decoratedUsers.length === 0) {
        usrTbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4 small">Không có khách hàng nào phù hợp.</td></tr>`;
    } else {
        decoratedUsers.forEach((u, i) => {
            usrTbody.innerHTML += `
                <tr>
                    <td>${i + 1}</td>
                    <td class="fw-semibold">${u.username}</td>
                    <td>${u.email}</td>
                    <td class="text-center fw-bold text-primary">${u.orderCount}</td>
                    <td class="fw-bold text-success text-nowrap">${u.totalSpent.toLocaleString('vi-VN')}<u>đ</u></td>
                    <td><span class="badge bg-light text-dark border">${u.provider || 'Trực tiếp'}</span></td>
                    <td class="text-end text-nowrap">
                        <button type="button" class="btn btn-sm btn-outline-success me-1" onclick="openCustomerDetailModal(${u.origIdx})" title="Xem lịch sử đơn"><i class="bi bi-clock-history"></i></button>
                        <button type="button" class="btn btn-sm btn-outline-primary me-1" onclick="openEditUserModal(${u.origIdx})" title="Sửa thông tin"><i class="bi bi-pencil-square"></i></button>
                        <button type="button" class="btn btn-sm btn-outline-danger" onclick="deleteRegisteredUser(${u.origIdx})" title="Xóa tài khoản"><i class="bi bi-trash"></i></button>
                    </td>
                </tr>
            `;
        });
    }

    // ===== 4. LIÊN HỆ & TƯ VẤN (LỌC + TÌM KIẾM + GHI CHÚ PHẢN HỒI) =====
    let contacts = JSON.parse(localStorage.getItem('contactRequests')) || [];
    let contactTbody = document.getElementById('contactsTableBody');
    if (contactTbody) {
        let unreadCount = contacts.filter(c => !c.resolved).length;
        const badgeEl = document.getElementById('unreadContactsBadge');
        if (badgeEl) {
            badgeEl.textContent = unreadCount;
            badgeEl.style.display = unreadCount > 0 ? 'inline-block' : 'none';
        }
        const contactKw = normalizeSearchText(document.getElementById('adminContactSearch')?.value || '');
        const visibleContacts = contacts.map((c, idx) => ({ ...c, origIdx: idx })).reverse().filter(c => {
            if (adminContactFilter === 'pending' && c.resolved) return false;
            if (adminContactFilter === 'resolved' && !c.resolved) return false;
            if (contactKw) {
                const hay = normalizeSearchText(`${c.name || ''} ${c.phone || ''} ${c.email || ''} ${c.topic || ''} ${c.message || ''} ${c.replyNote || ''}`);
                if (!hay.includes(contactKw)) return false;
            }
            return true;
        });
        if (visibleContacts.length === 0) {
            contactTbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4 small">Không có yêu cầu liên hệ nào phù hợp.</td></tr>`;
        } else {
            contactTbody.innerHTML = visibleContacts.map(c => `
                <tr>
                    <td class="small text-muted text-nowrap">${c.createdAt || ''}</td>
                    <td>
                        <div class="fw-semibold">${c.name || ''}</div>
                        <div class="small text-muted">${c.phone || ''} • ${c.email || ''}</div>
                    </td>
                    <td><span class="badge bg-light text-dark border">${c.topic || 'Tư vấn'}</span></td>
                    <td class="small" style="max-width: 300px;">
                        <div>${c.message || ''}</div>
                        ${c.replyNote ? `<div class="mt-1 p-2 rounded bg-light border-start border-3 border-success text-success" style="font-size: 11.5px;"><strong>Ghi chú xử lý:</strong> ${c.replyNote}</div>` : ''}
                    </td>
                    <td>${c.resolved ? '<span class="badge bg-success">Đã phản hồi</span>' : '<span class="badge bg-warning text-dark">Chờ phản hồi</span>'}</td>
                    <td class="text-end text-nowrap">
                        <button class="btn btn-sm ${c.resolved ? 'btn-outline-secondary' : 'btn-outline-success'} fw-semibold me-1" onclick="openContactReplyModal(${c.origIdx})"><i class="bi bi-reply"></i> ${c.resolved ? 'Sửa ghi chú' : 'Phản hồi'}</button>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteContactRequest(${c.origIdx})" title="Xóa yêu cầu"><i class="bi bi-trash"></i></button>
                    </td>
                </tr>
            `).join('');
        }
    }

    // ===== 5. TỔNG QUAN DASHBOARD V2 =====
    const newIdInput = document.getElementById('newProdId');
    if (newIdInput && !newIdInput.value.trim()) newIdInput.value = getNextAvailableProdId();

    renderAdminReviews();
    updateNewProductLivePreview();
    renderDashboardV2(inventory, orders, users, contacts);
}

function markContactResolved(idx) {
    let contacts = JSON.parse(localStorage.getItem('contactRequests')) || [];
    if (!contacts[idx]) return;
    contacts[idx].resolved = true;
    localStorage.setItem('contactRequests', JSON.stringify(contacts));
    showToast('Đã đánh dấu yêu cầu liên hệ là đã phản hồi.');
    renderAdminData();
}

function deleteContactRequest(idx) {
    openConfirmModal('Bạn có chắc muốn xóa yêu cầu liên hệ này?', function() {
        let contacts = JSON.parse(localStorage.getItem('contactRequests')) || [];
        contacts.splice(idx, 1);
        localStorage.setItem('contactRequests', JSON.stringify(contacts));
        showToast('Đã xóa yêu cầu liên hệ.');
        renderAdminData();
    });
}

function handleAddNewProduct(e) {
    e.preventDefault();
    let name = document.getElementById('newProdName').value.trim();
    let brand = document.getElementById('newProdBrand').value.trim() || 'Chính hãng';
    let cat = document.getElementById('newProdCategory').value;
    let price = parseInt(document.getElementById('newProdPrice').value) || 0;
    let discountPercent = Math.min(80, Math.max(0, parseInt(document.getElementById('newProdDiscount').value) || 0));
    let originalPrice = discountPercent > 0 ? Math.round(price / (1 - discountPercent / 100) / 1000) * 1000 : price;
    let stock = parseInt(document.getElementById('newProdStock').value) || 0;
    let origin = document.getElementById('newProdOrigin').value.trim();
    let packaging = document.getElementById('newProdPackaging').value.trim();
    let imgUrl = document.getElementById('newProdImgUrl').value.trim();
    let desc = document.getElementById('newProdDesc').value.trim();
    let ingredients = document.getElementById('newProdIngredients').value.trim();
    let uses = document.getElementById('newProdUses').value.trim();
    let usage = document.getElementById('newProdUsage').value.trim();
    let targetUsers = document.getElementById('newProdTargetUsers').value.trim();
    let storageGuide = document.getElementById('newProdStorage').value.trim();
    let returnPolicy = document.getElementById('newProdReturnPolicy').value.trim();
    let finalImg = uploadedBase64Img || imgUrl || 'https://via.placeholder.com/200x160?text=SP';

    let inventory = initInventoryCommon();
    let customId = (document.getElementById('newProdId').value || '').trim().toUpperCase();
    let newId = customId || getNextAvailableProdId();
    if (inventory.some(p => (p.id || '').toUpperCase() === newId)) {
        showToast(`Mã sản phẩm "${newId}" đã tồn tại, vui lòng chọn mã khác!`);
        return;
    }

    inventory.push({
        id: newId,
        name,
        brand,
        category: cat,
        price,
        originalPrice,
        discountPercent,
        rating: 5.0,
        reviewCount: 0,
        stock,
        sold: 0,
        origin,
        packaging,
        img: finalImg,
        description: desc,
        ingredients,
        uses,
        usage,
        targetUsers,
        storageGuide,
        returnPolicy,
        createdAt: Date.now(),
        isNew: true
    });
    localStorage.setItem('inventoryProducts', JSON.stringify(inventory));

    uploadedBase64Img = '';
    document.getElementById('newProdImgPreview').src = 'https://via.placeholder.com/200x160?text=SP';
    showToast('Đã thêm sản phẩm mới vào kho!');
    e.target.reset();
    document.getElementById('newProdId').value = getNextAvailableProdId();
    document.getElementById('newProdBrand').value = 'Chính hãng';
    document.getElementById('newProdDiscount').value = '15';
    document.getElementById('newProdStock').value = '50';
    document.getElementById('newProdImgUrl').value = 'https://via.placeholder.com/200x160?text=SP';
    renderAdminData();
    showSection('products');
}

let adminOrderFilter = 'all';
let orderDetailModalInstance = null;
let shipModalInstance = null;
let shipTargetOrderIdx = -1;

function setAdminOrderFilter(status, btn) {
    adminOrderFilter = status;
    document.querySelectorAll('#adminOrderTabs button').forEach(b => {
        b.className = 'btn btn-sm btn-outline-secondary fw-semibold';
    });
    if (btn) btn.className = 'btn btn-sm btn-success fw-semibold';
    renderAdminData();
}

function appendOrderLog(ord, title, note) {
    if (!Array.isArray(ord.timeline)) ord.timeline = [];
    ord.timeline.push({ time: new Date().toLocaleString('vi-VN'), title, note });
}

function autoGenerateTrackingCode() {
    const carrier = document.getElementById('shipCarrierSelect').value;
    let prefix = 'GHN';
    if (carrier.includes('GHTK')) prefix = 'GHTK';
    else if (carrier.includes('Viettel')) prefix = 'VTP';
    const rand = Math.floor(100000 + Math.random() * 900000);
    document.getElementById('shipTrackingInput').value = `${prefix}${rand}`;
}

function openShipOrderModal(index) {
    shipTargetOrderIdx = index;
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    const ord = orders[index];
    document.getElementById('shipOrderCodeLabel').textContent = (ord && ord.orderCode) ? '#' + ord.orderCode : '#DH0' + (index + 1);
    autoGenerateTrackingCode();
    if (!shipModalInstance) {
        shipModalInstance = new bootstrap.Modal(document.getElementById('shipOrderModal'));
    }
    shipModalInstance.show();
}

function confirmHandoverShipping() {
    const carrier = document.getElementById('shipCarrierSelect').value;
    const tracking = (document.getElementById('shipTrackingInput').value || '').trim().toUpperCase();
    if (!tracking) {
        showToast('Vui lòng nhập mã vận đơn.');
        return;
    }
    let orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    const ord = orders[shipTargetOrderIdx];
    if (!ord) return;

    ord.carrier = carrier;
    ord.trackingCode = tracking;
    ord.orderStatus = 'Đang giao hàng';
    ord.status = 'Đang giao hàng';
    appendOrderLog(ord, 'Đã bàn giao cho đơn vị vận chuyển', `Đơn vị: ${carrier} — Mã vận đơn: ${tracking}`);
    localStorage.setItem('ordersList', JSON.stringify(orders));
    if (shipModalInstance) shipModalInstance.hide();
    if (orderDetailModalInstance) orderDetailModalInstance.hide();
    const shippedCode = ord.orderCode ? '#' + ord.orderCode : `#DH0${shipTargetOrderIdx + 1}`;
    showToast(`Đã bàn giao đơn ${shippedCode} cho ${carrier}.`);
    renderAdminData();
}

function openOrderDetailModal(index) {
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    const ord = orders[index];
    if (!ord) return;

    const code = ord.orderCode ? '#' + ord.orderCode : '#DH0' + (index + 1);
    const isCod = (ord.paymentMethod || '').includes('COD');
    const ordStatus = ord.orderStatus || (ord.status === 'Đã thanh toán' ? 'Hoàn tất' : 'Chờ xác nhận');
    const payStatus = ord.paymentStatus || (ord.status === 'Đã thanh toán' ? 'Đã thanh toán' : (isCod ? 'Chưa thanh toán' : 'Chờ xác nhận CK'));

    document.getElementById('detailOrderCode').textContent = code;

    const hasItemsArray = Array.isArray(ord.items) && ord.items.length > 0;
    const totalSkuCount = hasItemsArray ? ord.items.length : 1;
    const totalBoxCount = hasItemsArray
        ? ord.items.reduce((s, it) => s + (parseInt(it.qty) || 1), 0)
        : (parseInt(ord.qty) || 1);

    const itemsRows = hasItemsArray
        ? ord.items.map(it => {
            const qty = parseInt(it.qty) || 1;
            const price = parseInt(it.price) || 0;
            return `
            <tr>
                <td>
                    <div class="order-detail-prod-cell">
                        <img src="${it.img}" class="order-detail-prod-thumb" alt="${it.name}">
                        <div class="order-detail-prod-name" title="${it.name}">${it.name}</div>
                    </div>
                </td>
                <td class="text-center fw-semibold text-nowrap">${qty}</td>
                <td class="text-end text-muted text-nowrap" style="font-variant-numeric: tabular-nums;">${price.toLocaleString('vi-VN')}đ</td>
                <td class="text-end fw-bold text-dark text-nowrap" style="font-variant-numeric: tabular-nums;">${(price * qty).toLocaleString('vi-VN')}đ</td>
            </tr>`;
        }).join('')
        : `<tr><td colspan="4">${ord.productName}</td></tr>`;

    const logs = Array.isArray(ord.timeline) && ord.timeline.length > 0
        ? ord.timeline
        : [{ time: ord.createdAt || '', title: ordStatus, note: 'Đơn hàng được tạo trên hệ thống.' }];

    document.getElementById('orderDetailBody').innerHTML = `
        <div class="row g-2 mb-3 small">
            <div class="col-md-6">
                <div class="p-3 rounded-3 bg-light border h-100">
                    <div class="fw-bold text-success mb-1">Thông tin người nhận</div>
                    <div><strong>${ord.customerName || 'Khách hàng'}</strong>${ord.phone ? ` · <span class="text-muted">${ord.phone}</span>` : ''}</div>
                    ${ord.email ? `<div class="text-muted">${ord.email}</div>` : ''}
                    <div class="text-muted mt-1">${ord.address || 'Chưa có địa chỉ'}</div>
                    ${ord.note ? `<div class="text-primary mt-1">Ghi chú: ${ord.note}</div>` : ''}
                </div>
            </div>
            <div class="col-md-6">
                <div class="p-3 rounded-3 bg-light border h-100">
                    <div class="fw-bold text-success mb-1">Trạng thái và Vận chuyển</div>
                    <div>Trạng thái đơn: <strong>${ordStatus}</strong></div>
                    <div>Thanh toán: <strong>${payStatus}</strong> <span class="text-muted">(${ord.paymentMethod})</span></div>
                    ${ord.voucherCode ? `<div>Mã giảm giá: <strong class="text-success">${ord.voucherCode}</strong></div>` : ''}
                    ${ord.trackingCode ? `<div class="mt-1">Vận chuyển: <strong>${ord.carrier}</strong> — <strong class="text-success">${ord.trackingCode}</strong></div>` : ''}
                    ${ord.cancelReason ? `<div class="text-danger mt-1">Lý do: ${ord.cancelReason}</div>` : ''}
                </div>
            </div>
        </div>

        <div class="order-detail-items-box mb-3">
            <div class="order-detail-items-head">
                <span>Danh sách sản phẩm</span>
                <span class="badge bg-success-subtle text-success rounded-pill">${totalSkuCount} sản phẩm · ${totalBoxCount} hộp</span>
            </div>
            <div class="order-detail-items-scroll">
                <table class="table order-detail-items-table align-middle">
                    <thead>
                        <tr>
                            <th>Sản phẩm</th>
                            <th class="text-center" style="width: 52px;">SL</th>
                            <th class="text-end" style="width: 96px;">Đơn giá</th>
                            <th class="text-end" style="width: 112px;">Thành tiền</th>
                        </tr>
                    </thead>
                    <tbody>${itemsRows}</tbody>
                </table>
            </div>
            <div class="order-detail-total-bar">
                <span class="fw-bold small text-dark">Tổng thanh toán</span>
                <strong class="text-danger fs-5" style="font-variant-numeric: tabular-nums;">${(parseInt(ord.total) || 0).toLocaleString('vi-VN')}đ</strong>
            </div>
        </div>

        <div class="p-3 rounded-3 border bg-light">
            <div class="fw-bold small text-dark mb-2">Lịch sử xử lý đơn hàng (${logs.length})</div>
            <div class="order-detail-logs-scroll">
                ${logs.slice().reverse().map(l => `
                    <div class="small mb-2 pb-2 border-bottom">
                        <div class="fw-semibold text-success">${l.title} <span class="text-muted fw-normal" style="font-size:11px;">(${l.time})</span></div>
                        <div class="text-secondary" style="font-size:12px;">${l.note || ''}</div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;

    let footerHtml = `<button type="button" class="btn btn-outline-dark btn-sm me-auto" onclick="printOrderInvoice(${index})"><i class="bi bi-printer me-1"></i> In phiếu giao hàng</button><button type="button" class="btn btn-light btn-sm" data-bs-dismiss="modal">Đóng</button>`;
    if (ordStatus === 'Chờ xác nhận') {
        footerHtml += `
            <button type="button" class="btn btn-outline-danger btn-sm" onclick="cancelOrder(${index}, 'cancel')">Hủy đơn</button>
            <button type="button" class="btn btn-success btn-sm fw-bold" onclick="updateOrderFlow(${index}, '${isCod ? 'approve_cod' : 'approve_bank'}')">${isCod ? 'Duyệt đơn hàng' : 'Xác nhận tiền về và Duyệt đơn'}</button>
        `;
    } else if (ordStatus === 'Đang chuẩn bị') {
        footerHtml += `
            <button type="button" class="btn btn-outline-danger btn-sm" onclick="cancelOrder(${index}, 'cancel')">Hủy đơn</button>
            <button type="button" class="btn btn-primary btn-sm fw-bold" onclick="openShipOrderModal(${index})">Bàn giao vận chuyển</button>
        `;
    } else if (ordStatus === 'Đang giao hàng') {
        footerHtml += `
            <button type="button" class="btn btn-outline-danger btn-sm" onclick="cancelOrder(${index}, 'cancel')">Giao thất bại / Hủy</button>
            <button type="button" class="btn btn-success btn-sm fw-bold" onclick="updateOrderFlow(${index}, 'complete')">Xác nhận giao thành công</button>
        `;
    } else if (ordStatus === 'Hoàn tất') {
        footerHtml += `<button type="button" class="btn btn-outline-secondary btn-sm" onclick="cancelOrder(${index}, 'return')">Trả hàng / Hoàn tiền</button>`;
    } else {
        footerHtml += `<button type="button" class="btn btn-outline-danger btn-sm" onclick="deleteOrder(${index})">Xóa vĩnh viễn</button>`;
    }
    document.getElementById('orderDetailFooter').innerHTML = footerHtml;

    if (!orderDetailModalInstance) {
        orderDetailModalInstance = new bootstrap.Modal(document.getElementById('orderDetailModal'));
    }
    orderDetailModalInstance.show();
}

function updateOrderFlow(index, step) {
    let orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    const ord = orders[index];
    if (!ord) return;

    if (step === 'approve_cod') {
        ord.orderStatus = 'Đang chuẩn bị';
        ord.paymentStatus = 'Chưa thanh toán';
        ord.status = 'Đang chuẩn bị';
        appendOrderLog(ord, 'Cửa hàng đã xác nhận đơn hàng', 'Đơn COD đã được duyệt và đang tiến hành đóng gói.');
        showToast('Đã duyệt đơn hàng và chuyển sang Đang chuẩn bị.');
    } else if (step === 'approve_bank') {
        ord.orderStatus = 'Đang chuẩn bị';
        ord.paymentStatus = 'Đã thanh toán';
        ord.status = 'Đang chuẩn bị';
        appendOrderLog(ord, 'Đã xác nhận thanh toán chuyển khoản', 'Cửa hàng đã nhận tiền và đang đóng gói đơn hàng.');
        showToast('Đã xác nhận tiền về và chuyển đơn sang Đang chuẩn bị.');
    } else if (step === 'complete') {
        ord.orderStatus = 'Hoàn tất';
        ord.paymentStatus = 'Đã thanh toán';
        ord.status = 'Hoàn tất';
        appendOrderLog(ord, 'Giao hàng thành công', 'Khách hàng đã nhận đủ hàng và hoàn tất thanh toán.');
        showToast('Đơn hàng đã hoàn tất và ghi nhận doanh thu.');
    }

    localStorage.setItem('ordersList', JSON.stringify(orders));
    if (orderDetailModalInstance) orderDetailModalInstance.hide();
    renderAdminData();
}

function cancelOrder(index, type = 'cancel') {
    const msg = type === 'return'
        ? 'Xác nhận khách trả hàng, hoàn tiền và cộng trả lại số lượng vào kho?'
        : 'Xác nhận hủy đơn hàng này và hoàn lại số lượng vào kho?';
    openConfirmModal(msg, function() {
        let orders = JSON.parse(localStorage.getItem('ordersList')) || [];
        const ord = orders[index];
        if (!ord) return;

        if (Array.isArray(ord.items)) {
            let inventory = initInventoryCommon();
            ord.items.forEach(item => {
                const qty = parseInt(item.qty) || 0;
                const idx = inventory.findIndex(p => p.id === item.id || p.name === item.name);
                if (idx !== -1) {
                    inventory[idx].stock = (parseInt(inventory[idx].stock) || 0) + qty;
                    inventory[idx].sold = Math.max(0, (parseInt(inventory[idx].sold) || 0) - qty);
                }
            });
            localStorage.setItem('inventoryProducts', JSON.stringify(inventory));
        }

        const wasPaid = ord.paymentStatus === 'Đã thanh toán' || ord.status === 'Đã thanh toán';
        ord.orderStatus = type === 'return' ? 'Đã trả hàng' : 'Đã hủy';
        ord.paymentStatus = wasPaid ? 'Đã hoàn tiền' : 'Đã hủy';
        ord.status = ord.orderStatus;
        ord.cancelReason = type === 'return' ? 'Quản trị viên xác nhận trả hàng' : 'Quản trị viên hủy đơn';
        appendOrderLog(ord, ord.orderStatus, 'Số lượng sản phẩm đã được hoàn lại tồn kho.');
        localStorage.setItem('ordersList', JSON.stringify(orders));
        if (orderDetailModalInstance) orderDetailModalInstance.hide();
        showToast(type === 'return' ? 'Đã xử lý trả hàng, hoàn tiền và hoàn kho.' : 'Đã hủy đơn hàng và hoàn lại tồn kho.');
        renderAdminData();
    });
}

function deleteOrder(index) {
    openConfirmModal('Bạn có chắc muốn xóa vĩnh viễn đơn hàng này khỏi danh sách?', function() {
        let orders = JSON.parse(localStorage.getItem('ordersList')) || [];
        orders.splice(index, 1);
        localStorage.setItem('ordersList', JSON.stringify(orders));
        showToast('Đã xóa đơn hàng!');
        renderAdminData();
    });
}

function handleLogout() {
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('userRole');
    localStorage.removeItem('username');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('adminActiveTab');
    window.location.href = 'dangnhap.html?mode=admin';
}

let editUserModalInstance = null;

function normalizeTypoGmailCo(emailStr) {
    const raw = (emailStr || '').trim();
    if (!raw) return raw;
    if (/\.gmail\.co$/i.test(raw)) return raw.replace(/\.gmail\.co$/i, '@gmail.com');
    if (/@gmail\.co$/i.test(raw)) return raw.replace(/@gmail\.co$/i, '@gmail.com');
    return raw;
}

function fixTypoGmailCoInStorage() {
    let changed = false;
    const users = JSON.parse(localStorage.getItem('usersList')) || [];
    users.forEach(u => {
        const fixed = normalizeTypoGmailCo(u.email);
        if (fixed !== u.email) {
            u.email = fixed;
            changed = true;
        }
    });
    if (changed) localStorage.setItem('usersList', JSON.stringify(users));

    let ordChanged = false;
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    orders.forEach(o => {
        const f1 = normalizeTypoGmailCo(o.email);
        const f2 = normalizeTypoGmailCo(o.userEmail);
        if (f1 !== o.email) { o.email = f1; ordChanged = true; }
        if (f2 !== o.userEmail) { o.userEmail = f2; ordChanged = true; }
    });
    if (ordChanged) localStorage.setItem('ordersList', JSON.stringify(orders));

    let ctChanged = false;
    const contacts = JSON.parse(localStorage.getItem('contactRequests')) || [];
    contacts.forEach(c => {
        const fc = normalizeTypoGmailCo(c.email);
        if (fc !== c.email) { c.email = fc; ctChanged = true; }
    });
    if (ctChanged) localStorage.setItem('contactRequests', JSON.stringify(contacts));

    const curEmail = localStorage.getItem('userEmail') || '';
    const fixedCur = normalizeTypoGmailCo(curEmail);
    if (fixedCur !== curEmail) localStorage.setItem('userEmail', fixedCur);
}

function openEditUserModal(origIdx) {
    const users = JSON.parse(localStorage.getItem('usersList')) || [];
    const u = users[origIdx];
    if (!u) return;
    document.getElementById('editUserOrigIndex').value = origIdx;
    document.getElementById('editUserName').value = u.username || '';
    document.getElementById('editUserEmail').value = u.email || '';
    if (!editUserModalInstance) {
        editUserModalInstance = new bootstrap.Modal(document.getElementById('editUserModal'));
    }
    editUserModalInstance.show();
}

function saveEditedUser(e) {
    e.preventDefault();
    const idx = parseInt(document.getElementById('editUserOrigIndex').value);
    const newName = document.getElementById('editUserName').value.trim();
    const newEmail = document.getElementById('editUserEmail').value.trim().toLowerCase();
    if (newName.length < 2) {
        showToast('Vui lòng nhập họ tên hợp lệ.');
        return;
    }
    if (!isValidEmailStrict(newEmail)) {
        showToast('Vui lòng nhập địa chỉ email hợp lệ.');
        return;
    }
    const users = JSON.parse(localStorage.getItem('usersList')) || [];
    if (!users[idx]) return;
    if (users.some((u, i) => i !== idx && (u.email || '').toLowerCase() === newEmail)) {
        showToast('Email này đã tồn tại trên hệ thống.');
        return;
    }
    const oldEmail = (users[idx].email || '').toLowerCase();
    users[idx].username = newName;
    users[idx].email = newEmail;
    localStorage.setItem('usersList', JSON.stringify(users));

    if (oldEmail && oldEmail !== newEmail) {
        const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
        let ordChanged = false;
        orders.forEach(o => {
            if ((o.userEmail || '').toLowerCase() === oldEmail) { o.userEmail = newEmail; ordChanged = true; }
            if ((o.email || '').toLowerCase() === oldEmail) { o.email = newEmail; ordChanged = true; }
        });
        if (ordChanged) localStorage.setItem('ordersList', JSON.stringify(orders));
    }
    if (editUserModalInstance) editUserModalInstance.hide();
    showToast('Đã cập nhật thông tin khách hàng.');
    renderAdminData();
}

function deleteRegisteredUser(origIdx) {
    openConfirmModal('Bạn có chắc muốn xóa tài khoản khách hàng này?', function() {
        const users = JSON.parse(localStorage.getItem('usersList')) || [];
        users.splice(origIdx, 1);
        localStorage.setItem('usersList', JSON.stringify(users));
        showToast('Đã xóa tài khoản khách hàng.');
        renderAdminData();
    });
}

function jumpToOrderStatus(status) {
    showSection('orders');
    const btn = document.querySelector(`#adminOrderTabs button[data-order-filter="${status}"]`);
    setAdminOrderFilter(status, btn);
}

function jumpToLowStock() {
    showSection('products');
    const card = document.querySelector('#prodQuickSummary [data-stock-filter="low"]');
    setProductStockQuickFilter('low', card);
}

function setProductStockQuickFilter(filter, cardEl) {
    adminProdStockFilter = filter;
    adminProdPage = 1;
    document.querySelectorAll('#prodQuickSummary .mini-summary-card').forEach(c => c.classList.remove('is-active'));
    if (cardEl) cardEl.classList.add('is-active');
    renderAdminData();
}

function toggleProductSelect(prodId, isChecked) {
    if (isChecked) selectedProdIds.add(prodId);
    else selectedProdIds.delete(prodId);
    updateBulkActionBar();
}

function toggleSelectAllVisibleProducts(isChecked) {
    document.querySelectorAll('.prod-row-check').forEach(cb => {
        cb.checked = isChecked;
        if (isChecked) selectedProdIds.add(cb.value);
        else selectedProdIds.delete(cb.value);
    });
    updateBulkActionBar();
}

function updateBulkActionBar() {
    const bar = document.getElementById('prodBulkBar');
    const cnt = document.getElementById('bulkSelectedCount');
    if (!bar || !cnt) return;
    cnt.textContent = selectedProdIds.size;
    bar.classList.toggle('show', selectedProdIds.size > 0);
}

function clearBulkSelection() {
    selectedProdIds.clear();
    renderAdminData();
}

function bulkRestockSelected(addQty) {
    if (selectedProdIds.size === 0) return;
    let inventory = initInventoryCommon();
    let count = 0;
    inventory.forEach(p => {
        if (selectedProdIds.has(p.id)) {
            p.stock = (parseInt(p.stock) || 0) + addQty;
            count++;
        }
    });
    localStorage.setItem('inventoryProducts', JSON.stringify(inventory));
    selectedProdIds.clear();
    showToast(`Đã nhập thêm +${addQty} tồn kho cho ${count} sản phẩm.`);
    renderAdminData();
}

function bulkDeleteSelected() {
    if (selectedProdIds.size === 0) return;
    const count = selectedProdIds.size;
    openConfirmModal(`Bạn có chắc muốn xóa ${count} sản phẩm đã chọn khỏi kho?`, function() {
        let inventory = initInventoryCommon();
        inventory = inventory.filter(p => !selectedProdIds.has(p.id));
        localStorage.setItem('inventoryProducts', JSON.stringify(inventory));
        selectedProdIds.clear();
        showToast(`Đã xóa ${count} sản phẩm khỏi kho.`);
        renderAdminData();
    });
}

function exportProductsCsv() {
    const inventory = initInventoryCommon();
    const lines = [['Ma SP', 'Ten San Pham', 'Thuong Hieu', 'Danh Muc', 'Gia Ban', 'Giam Gia %', 'Ton Kho', 'Da Ban'].join(',')];
    inventory.forEach(p => {
        lines.push([p.id, p.name, p.brand || '', p.category || '', p.price || 0, p.discountPercent || 0, p.stock || 0, p.sold || 0]
            .map(v => '"' + String(v).replace(/"/g, '""') + '"').join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kho-hang-antammart-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Đã xuất danh sách ${inventory.length} sản phẩm ra CSV.`);
}

function printOrderInvoice(index) {
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    const ord = orders[index];
    if (!ord) return;
    const code = ord.orderCode ? '#' + ord.orderCode : '#DH0' + (index + 1);
    const rows = Array.isArray(ord.items) && ord.items.length > 0
        ? ord.items.map((it, idx) => `<tr><td>${idx + 1}</td><td>${it.name}</td><td style="text-align:center">${it.qty}</td><td style="text-align:right">${(parseInt(it.price) || 0).toLocaleString('vi-VN')}đ</td><td style="text-align:right">${((parseInt(it.price) || 0) * (parseInt(it.qty) || 1)).toLocaleString('vi-VN')}đ</td></tr>`).join('')
        : `<tr><td>1</td><td>${ord.productName || ''}</td><td style="text-align:center">${ord.qty || 1}</td><td style="text-align:right">-</td><td style="text-align:right">${(parseInt(ord.total) || 0).toLocaleString('vi-VN')}đ</td></tr>`;
    const w = window.open('', '_blank', 'width=820,height=720');
    if (!w) { showToast('Trình duyệt đang chặn cửa sổ in.'); return; }
    w.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><title>Phiếu giao hàng ${code}</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#111}h2{margin:0;color:#0f4c3a}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:8px;font-size:13px}th{background:#f1f5f9;text-align:left}.head{display:flex;justify-content:space-between;border-bottom:2px solid #0f4c3a;padding-bottom:12px;margin-bottom:16px}.meta{display:flex;justify-content:space-between;gap:20px;font-size:13px;line-height:1.6}</style></head><body><div class="head"><div><h2>AN TÂM MART</h2><div>Thực phẩm chức năng chính hãng · Hotline: 0914636372</div></div><div style="text-align:right"><strong>PHIẾU GIAO HÀNG</strong><div>Mã đơn: <strong>${code}</strong></div><div>Ngày: ${ord.createdAt || ''}</div></div></div><div class="meta"><div><strong>Người nhận:</strong> ${ord.customerName || ''}<br><strong>SĐT:</strong> ${ord.phone || ''}<br><strong>Địa chỉ:</strong> ${ord.address || ''}</div><div><strong>Thanh toán:</strong> ${ord.paymentMethod || ''}<br><strong>Trạng thái:</strong> ${ord.paymentStatus || ord.status || ''}<br>${ord.trackingCode ? `<strong>Vận đơn:</strong> ${ord.carrier || ''} - ${ord.trackingCode}` : ''}</div></div><table><thead><tr><th>STT</th><th>Sản phẩm</th><th style="text-align:center">SL</th><th style="text-align:right">Đơn giá</th><th style="text-align:right">Thành tiền</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td colspan="4" style="text-align:right;font-weight:bold">TỔNG THANH TOÁN</td><td style="text-align:right;font-weight:bold;color:#dc2626">${(parseInt(ord.total) || 0).toLocaleString('vi-VN')}đ</td></tr></tfoot></table><p style="margin-top:24px;font-size:12px;color:#64748b">Cảm ơn quý khách đã tin tưởng lựa chọn An Tâm Mart!</p></body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 300);
}

function updateNewProductLivePreview() {
    const name = (document.getElementById('newProdName')?.value || '').trim();
    const brand = (document.getElementById('newProdBrand')?.value || '').trim() || 'Chính hãng';
    const origin = (document.getElementById('newProdOrigin')?.value || '').trim();
    const pack = (document.getElementById('newProdPackaging')?.value || '').trim() || 'Hộp tiêu chuẩn';
    const price = parseInt(document.getElementById('newProdPrice')?.value) || 0;
    const disc = Math.min(80, Math.max(0, parseInt(document.getElementById('newProdDiscount')?.value) || 0));
    const stock = parseInt(document.getElementById('newProdStock')?.value) || 0;
    const origPrice = (price > 0 && disc > 0) ? Math.round(price / (1 - disc / 100) / 1000) * 1000 : price;

    const metaEl = document.getElementById('livePreviewMeta');
    const nameEl = document.getElementById('livePreviewName');
    const priceEl = document.getElementById('livePreviewPrice');
    const origEl = document.getElementById('livePreviewOrigPrice');
    const discEl = document.getElementById('livePreviewDiscBadge');
    const stockEl = document.getElementById('livePreviewStock');
    const packEl = document.getElementById('livePreviewPack');
    const hintEl = document.getElementById('newProdPriceCalcHint');

    if (metaEl) metaEl.textContent = [brand, origin].filter(Boolean).join(' · ');
    if (nameEl) nameEl.textContent = name || 'Tên sản phẩm mới sẽ hiển thị tại đây';
    if (priceEl) priceEl.textContent = price.toLocaleString('vi-VN') + 'đ';
    if (origEl) {
        origEl.textContent = origPrice.toLocaleString('vi-VN') + 'đ';
        origEl.style.display = (price > 0 && disc > 0) ? 'inline' : 'none';
    }
    if (discEl) {
        discEl.textContent = `-${disc}%`;
        discEl.style.display = (price > 0 && disc > 0) ? 'inline-block' : 'none';
    }
    if (stockEl) {
        stockEl.textContent = stock > 0 ? `Còn hàng (${stock})` : 'Hết hàng';
        stockEl.className = stock > 0 ? 'text-success fw-semibold' : 'text-danger fw-bold';
    }
    if (packEl) packEl.textContent = pack;
    if (hintEl) {
        hintEl.innerHTML = price > 0
            ? `Giá niêm yết gốc tự tính: <strong>${origPrice.toLocaleString('vi-VN')}đ</strong> · Khách tiết kiệm: <strong class="text-success">${(origPrice - price).toLocaleString('vi-VN')}đ</strong>`
            : 'Nhập giá bán và % giảm giá để tự động tính giá niêm yết gốc.';
    }
}

function fillSampleProductForm() {
    document.getElementById('newProdId').value = getNextAvailableProdId();
    document.getElementById('newProdName').value = 'Viên Uống Vitamin D3 + K2 MK7 Hỗ Trợ Xương Chắc Khỏe';
    document.getElementById('newProdBrand').value = 'Healthy Care';
    document.getElementById('newProdCategory').value = 'Xương khớp và Cơ bắp';
    document.getElementById('newProdPrice').value = '345000';
    document.getElementById('newProdDiscount').value = '15';
    document.getElementById('newProdStock').value = '40';
    document.getElementById('newProdOrigin').value = 'Úc';
    document.getElementById('newProdPackaging').value = 'Hộp 60 viên nang mềm';
    document.getElementById('newProdDesc').value = 'Kết hợp Vitamin D3 và K2 MK7 giúp tăng cường hấp thu Canxi vào xương và răng.';
    document.getElementById('newProdIngredients').value = 'Vitamin D3 (Cholecalciferol) 1000 IU, Vitamin K2 (Menaquinone-7) 45 mcg.';
    document.getElementById('newProdUses').value = 'Hỗ trợ tăng cường hấp thu canxi, duy trì mật độ xương và hệ miễn dịch khỏe mạnh.';
    document.getElementById('newProdUsage').value = 'Uống 1 viên/ngày ngay sau bữa ăn sáng.';
    document.getElementById('newProdTargetUsers').value = 'Người trưởng thành cần bổ sung Vitamin D3, K2 và hỗ trợ sức khỏe xương khớp.';
    updateNewProductLivePreview();
    showToast('Đã điền sẵn dữ liệu mẫu để bạn kiểm tra nhanh.');
}

function openCustomerDetailModal(origIdx) {
    const users = JSON.parse(localStorage.getItem('usersList')) || [];
    const u = users[origIdx];
    if (!u) return;
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    const em = (u.email || '').trim().toLowerCase();
    const userOrders = orders.map((o, idx) => ({ ...o, origIdx: idx })).filter(o => ((o.userEmail || o.email || '').trim().toLowerCase() === em));
    const validSpent = userOrders.filter(o => !['Đã hủy', 'Đã trả hàng'].includes(o.orderStatus || o.status || '')).reduce((s, o) => s + (parseInt(o.total) || 0), 0);

    document.getElementById('customerDetailNameLabel').textContent = u.username || u.email;
    document.getElementById('customerDetailBody').innerHTML = `
        <div class="row g-3 mb-3 small">
            <div class="col-md-6"><div class="p-3 rounded-3 bg-light border"><div><strong>${u.username || 'Khách hàng'}</strong></div><div class="text-muted">Email: ${u.email || ''}</div><div class="text-muted">Nguồn đăng ký: ${u.provider || 'Trực tiếp'}</div></div></div>
            <div class="col-md-6"><div class="p-3 rounded-3 bg-light border"><div>Tổng số đơn: <strong class="text-primary">${userOrders.length}</strong></div><div>Tổng chi tiêu hợp lệ: <strong class="text-success">${validSpent.toLocaleString('vi-VN')}đ</strong></div></div></div>
        </div>
        <div class="table-responsive">
            <table class="table table-sm table-bordered align-middle small mb-0">
                <thead class="table-light"><tr><th>Mã Đơn</th><th>Ngày Đặt</th><th>Sản Phẩm</th><th class="text-end">Tổng Tiền</th><th>Trạng Thái</th></tr></thead>
                <tbody>
                    ${userOrders.length === 0 ? '<tr><td colspan="5" class="text-center text-muted py-3">Khách hàng này chưa phát sinh đơn hàng nào.</td></tr>' : userOrders.slice().reverse().map(o => `
                        <tr>
                            <td class="fw-bold text-success">${o.orderCode ? '#' + o.orderCode : '#DH0' + (o.origIdx + 1)}</td>
                            <td>${o.createdAt || ''}</td>
                            <td style="max-width:240px;" class="text-truncate">${o.productName || ''}</td>
                            <td class="text-end fw-bold text-danger">${(parseInt(o.total) || 0).toLocaleString('vi-VN')}đ</td>
                            <td><span class="badge bg-light text-dark border">${o.orderStatus || o.status || 'Chờ xác nhận'}</span></td>
                        </tr>`).join('')}
                </tbody>
            </table>
        </div>
    `;
    if (!customerDetailModalInstance) customerDetailModalInstance = new bootstrap.Modal(document.getElementById('customerDetailModal'));
    customerDetailModalInstance.show();
}

function renderAdminReviews() {
    const tbody = document.getElementById('reviewsTableBody');
    if (!tbody) return;
    const inventory = initInventoryCommon();
    const prodMap = {};
    inventory.forEach(p => { prodMap[p.id] = p; });
    const allReviewsObj = JSON.parse(localStorage.getItem('productReviews')) || {};
    const flat = [];
    Object.entries(allReviewsObj).forEach(([prodId, list]) => {
        if (!Array.isArray(list)) return;
        list.forEach((r, idx) => {
            flat.push({ ...r, prodId, revIdx: idx, prod: prodMap[prodId] || { id: prodId, name: prodId, img: '' } });
        });
    });

    const total = flat.length;
    const avg = total > 0 ? (flat.reduce((s, r) => s + (Number(r.rating) || 0), 0) / total).toFixed(1) : '0.0';
    const fiveCnt = flat.filter(r => Number(r.rating) === 5).length;
    const unrepliedCnt = flat.filter(r => !r.shopReply).length;

    if (document.getElementById('revSumTotal')) document.getElementById('revSumTotal').textContent = total;
    if (document.getElementById('revSumAvg')) document.getElementById('revSumAvg').textContent = `${avg} ★`;
    if (document.getElementById('revSumFive')) document.getElementById('revSumFive').textContent = fiveCnt;
    if (document.getElementById('revSumUnreplied')) document.getElementById('revSumUnreplied').textContent = unrepliedCnt;
    const sideRevBadge = document.getElementById('sidebarReviewsBadge');
    if (sideRevBadge) {
        sideRevBadge.textContent = total;
        sideRevBadge.style.display = total > 0 ? 'inline-block' : 'none';
    }

    const kw = normalizeSearchText(document.getElementById('adminReviewSearch')?.value || '');
    const starFilter = document.getElementById('adminReviewStarFilter')?.value || 'all';
    const replyFilter = document.getElementById('adminReviewReplyFilter')?.value || 'all';

    const visible = flat.slice().reverse().filter(r => {
        const stars = Number(r.rating) || 0;
        if (starFilter === '5' && stars !== 5) return false;
        if (starFilter === '4' && stars !== 4) return false;
        if (starFilter === 'low' && stars > 3) return false;
        if (replyFilter === 'unreplied' && r.shopReply) return false;
        if (replyFilter === 'replied' && !r.shopReply) return false;
        if (kw) {
            const hay = normalizeSearchText(`${r.prod.name} ${r.prodId} ${r.author || ''} ${r.userEmail || ''} ${r.comment || ''} ${r.shopReply || ''}`);
            if (!hay.includes(kw)) return false;
        }
        return true;
    });

    if (visible.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4 small">Chưa có đánh giá sản phẩm nào phù hợp.</td></tr>`;
        return;
    }

    tbody.innerHTML = visible.map(r => `
        <tr>
            <td>
                <div class="d-flex align-items-center gap-2">
                    ${r.prod.img ? `<img src="${r.prod.img}" width="36" height="36" style="object-fit:contain;" class="rounded border bg-white p-1">` : ''}
                    <div style="max-width: 200px;">
                        <div class="fw-semibold small text-truncate" title="${r.prod.name}">${r.prod.name}</div>
                        <div class="text-muted" style="font-size: 11px;">${r.prodId}</div>
                    </div>
                </div>
            </td>
            <td>
                <div class="fw-semibold small">${r.author || 'Khách hàng'}</div>
                <div class="text-muted" style="font-size: 11px;">${r.userEmail || ''}</div>
            </td>
            <td class="text-nowrap">${renderStarsHtml(r.rating)} <span class="small fw-bold">(${r.rating}/5)</span></td>
            <td class="small" style="max-width: 300px;">
                <div>${r.comment || ''}</div>
                ${r.shopReply ? `<div class="mt-1 p-2 rounded bg-light border-start border-3 border-success text-success" style="font-size: 11.5px;"><strong>Phản hồi Shop:</strong> ${r.shopReply}</div>` : ''}
            </td>
            <td class="small text-muted text-nowrap">${r.date || ''}</td>
            <td class="text-end text-nowrap">
                <button type="button" class="btn btn-sm ${r.shopReply ? 'btn-outline-secondary' : 'btn-outline-success'} fw-semibold me-1" onclick="openReviewReplyModal('${r.prodId}', ${r.revIdx})"><i class="bi bi-reply"></i> ${r.shopReply ? 'Sửa' : 'Trả lời'}</button>
                <button type="button" class="btn btn-sm btn-outline-danger" onclick="deleteProductReview('${r.prodId}', ${r.revIdx})" title="Xóa đánh giá"><i class="bi bi-trash"></i></button>
            </td>
        </tr>
    `).join('');
}

function openReviewReplyModal(prodId, revIdx) {
    const allReviewsObj = JSON.parse(localStorage.getItem('productReviews')) || {};
    const item = allReviewsObj[prodId]?.[revIdx];
    if (!item) return;
    document.getElementById('replyReviewProdId').value = prodId;
    document.getElementById('replyReviewIndex').value = revIdx;
    document.getElementById('replyReviewQuote').innerHTML = `<strong>${item.author || 'Khách hàng'}</strong> (${item.rating} ★):<div class="mt-1 text-secondary">${item.comment || ''}</div>`;
    document.getElementById('replyReviewText').value = item.shopReply || '';
    if (!reviewReplyModalInstance) reviewReplyModalInstance = new bootstrap.Modal(document.getElementById('reviewReplyModal'));
    reviewReplyModalInstance.show();
}

function saveReviewReply(e) {
    e.preventDefault();
    const prodId = document.getElementById('replyReviewProdId').value;
    const revIdx = parseInt(document.getElementById('replyReviewIndex').value);
    const replyText = document.getElementById('replyReviewText').value.trim();
    const allReviewsObj = JSON.parse(localStorage.getItem('productReviews')) || {};
    if (!allReviewsObj[prodId]?.[revIdx]) return;
    allReviewsObj[prodId][revIdx].shopReply = replyText;
    allReviewsObj[prodId][revIdx].shopReplyAt = new Date().toLocaleDateString('vi-VN');
    localStorage.setItem('productReviews', JSON.stringify(allReviewsObj));
    if (reviewReplyModalInstance) reviewReplyModalInstance.hide();
    showToast('Đã gửi phản hồi chính thức cho đánh giá của khách hàng.');
    renderAdminReviews();
}

function deleteProductReview(prodId, revIdx) {
    openConfirmModal('Bạn có chắc muốn xóa đánh giá này khỏi sản phẩm?', function() {
        const allReviewsObj = JSON.parse(localStorage.getItem('productReviews')) || {};
        if (!Array.isArray(allReviewsObj[prodId])) return;
        allReviewsObj[prodId].splice(revIdx, 1);
        localStorage.setItem('productReviews', JSON.stringify(allReviewsObj));
        showToast('Đã xóa đánh giá sản phẩm.');
        renderAdminData();
    });
}

function setAdminContactFilter(status, btn) {
    adminContactFilter = status;
    document.querySelectorAll('#adminContactTabs button').forEach(b => {
        b.className = 'btn btn-sm btn-outline-secondary fw-semibold';
    });
    if (btn) btn.className = 'btn btn-sm btn-success fw-semibold';
    renderAdminData();
}

function openContactReplyModal(idx) {
    const contacts = JSON.parse(localStorage.getItem('contactRequests')) || [];
    const c = contacts[idx];
    if (!c) return;
    document.getElementById('replyContactIndex').value = idx;
    document.getElementById('replyContactQuote').innerHTML = `<strong>${c.name || ''}</strong> (${c.phone || ''}) · <em>${c.topic || 'Tư vấn'}</em><div class="mt-1 text-secondary">${c.message || ''}</div>`;
    document.getElementById('replyContactNote').value = c.replyNote || '';
    if (!contactReplyModalInstance) contactReplyModalInstance = new bootstrap.Modal(document.getElementById('contactReplyModal'));
    contactReplyModalInstance.show();
}

function saveContactReply(e) {
    e.preventDefault();
    const idx = parseInt(document.getElementById('replyContactIndex').value);
    const note = document.getElementById('replyContactNote').value.trim();
    const contacts = JSON.parse(localStorage.getItem('contactRequests')) || [];
    if (!contacts[idx]) return;
    contacts[idx].resolved = true;
    contacts[idx].replyNote = note;
    contacts[idx].resolvedAt = new Date().toLocaleString('vi-VN');
    localStorage.setItem('contactRequests', JSON.stringify(contacts));
    if (contactReplyModalInstance) contactReplyModalInstance.hide();
    showToast('Đã lưu ghi chú phản hồi và đánh dấu hoàn tất.');
    renderAdminData();
}

document.addEventListener('DOMContentLoaded', function() {
    fixTypoGmailCoInStorage();
    renderAdminData();
    const hashTab = (window.location.hash || '').replace('#', '');
    const savedTab = localStorage.getItem('adminActiveTab') || 'dashboard';
    showSection(hashTab || savedTab);
});
