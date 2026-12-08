if (localStorage.getItem('userRole') !== 'admin') {
    window.location.href = 'dangnhap.html?mode=admin';
}

let uploadedBase64Img = '';
let editedBase64Img = '';
let restockTargetId = '';
let editTargetId = '';
let restockModalInstance = null;
let editModalInstance = null;
let chartInventorySales = null;
let chartCategoryShare = null;
let chartOrderStatus = null;
let chartPaymentMethod = null;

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

function renderDashboardCharts(inventory, orders) {
    if (typeof Chart === 'undefined') return;
    const gridColor = '#f1f5f9';
    const tickColor = '#475569';
    const shortCatName = (c) => {
        const map = {
            'Tăng đề kháng và Miễn dịch': 'Tăng đề kháng',
            'Bổ não và Tăng cường trí nhớ': 'Bổ não',
            'Tiêu hóa và Sức khỏe đường ruột': 'Tiêu hóa',
            'Năng lượng và Thể lực': 'Năng lượng',
            'Bổ mắt và Sức khỏe thị lực': 'Bổ mắt',
            'Đẹp da, Tóc và Móng': 'Đẹp da, Tóc, Móng',
            'Tim mạch và Tuần hoàn': 'Tim mạch',
            'Xương khớp và Cơ bắp': 'Xương khớp',
            'Ngủ ngon và Giảm căng thẳng': 'Ngủ ngon',
            'Mẹ bầu và Em bé': 'Mẹ bầu và Em bé',
            'Thể thao và Kiểm soát cân nặng': 'Thể thao, Cân nặng'
        };
        return map[c] || c;
    };
    const shortProdName = (p) => {
        const clean = (p.name || p.id).replace(/^(Viên uống|Viên nén|Viên nhai|Viên sủi|Viên hỗ trợ|Siro|Dung dịch nhỏ giọt|Thực phẩm bảo vệ sức khỏe|Nước uống bổ sung|Sữa tăng cơ|Đạm thủy phân|Bột bổ sung|Cốm vi sinh|Cốm bổ sung|Men vi sinh)\s+/i, '');
        return clean.length > 24 ? clean.slice(0, 24) + '…' : clean;
    };

    // 1. Biểu đồ thanh ngang Top 6 sản phẩm bán chạy nhất
    const invCtx = document.getElementById('inventorySalesChart');
    if (invCtx) {
        if (chartInventorySales) chartInventorySales.destroy();
        const top6 = inventory.slice().sort((a, b) => (parseInt(b.sold) || 0) - (parseInt(a.sold) || 0)).slice(0, 6);
        chartInventorySales = new Chart(invCtx, {
            type: 'bar',
            data: {
                labels: top6.map(shortProdName),
                datasets: [
                    { label: 'Đã bán', data: top6.map(p => parseInt(p.sold) || 0), backgroundColor: '#0f4c3a', borderRadius: 6, barThickness: 12 },
                    { label: 'Tồn kho', data: top6.map(p => parseInt(p.stock) || 0), backgroundColor: '#cbd5e1', borderRadius: 6, barThickness: 12 }
                ]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top', align: 'end', labels: { boxWidth: 12, usePointStyle: true, pointStyle: 'circle', color: tickColor } },
                    tooltip: {
                        callbacks: {
                            title: (items) => top6[items[0].dataIndex].name
                        }
                    }
                },
                scales: {
                    x: { beginAtZero: true, grid: { color: gridColor }, ticks: { color: tickColor } },
                    y: { grid: { display: false }, ticks: { color: '#1e293b', font: { size: 11, weight: '600' } } }
                }
            }
        });
    }

    // 2. Biểu đồ thanh ngang phân bổ 11 danh mục (thay biểu đồ tròn bị rối chú thích)
    const catCtx = document.getElementById('categoryShareChart');
    if (catCtx) {
        if (chartCategoryShare) chartCategoryShare.destroy();
        const catMap = {};
        inventory.forEach(p => {
            const c = p.category || 'Khác';
            catMap[c] = (catMap[c] || 0) + 1;
        });
        const sortedCats = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
        chartCategoryShare = new Chart(catCtx, {
            type: 'bar',
            data: {
                labels: sortedCats.map(([k]) => shortCatName(k)),
                datasets: [{
                    label: 'Số sản phẩm',
                    data: sortedCats.map(([, v]) => v),
                    backgroundColor: '#198754',
                    hoverBackgroundColor: '#0f4c3a',
                    borderRadius: 6,
                    barThickness: 16
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            title: (items) => sortedCats[items[0].dataIndex][0],
                            label: (ctx) => ` ${ctx.parsed.x} sản phẩm`
                        }
                    }
                },
                scales: {
                    x: { beginAtZero: true, grid: { color: gridColor }, ticks: { stepSize: 2, color: tickColor } },
                    y: { grid: { display: false }, ticks: { color: '#1e293b', font: { size: 11, weight: '600' } } }
                }
            }
        });
    }

    // 3. Biểu đồ trạng thái đơn hàng gọn gàng
    const ordCtx = document.getElementById('orderStatusChart');
    if (ordCtx) {
        if (chartOrderStatus) chartOrderStatus.destroy();
        const statusCounts = {
            'Chờ xác nhận': 0,
            'Đang chuẩn bị': 0,
            'Đang giao hàng': 0,
            'Hoàn tất': 0,
            'Đã hủy / Trả hàng': 0
        };
        orders.forEach(o => {
            const st = o.orderStatus || (o.status === 'Đã thanh toán' ? 'Hoàn tất' : 'Chờ xác nhận');
            if (st === 'Chờ xác nhận') statusCounts['Chờ xác nhận']++;
            else if (st === 'Đang chuẩn bị') statusCounts['Đang chuẩn bị']++;
            else if (st === 'Đang giao hàng') statusCounts['Đang giao hàng']++;
            else if (st === 'Hoàn tất') statusCounts['Hoàn tất']++;
            else statusCounts['Đã hủy / Trả hàng']++;
        });
        chartOrderStatus = new Chart(ordCtx, {
            type: 'bar',
            data: {
                labels: Object.keys(statusCounts),
                datasets: [{
                    label: 'Số đơn hàng',
                    data: Object.values(statusCounts),
                    backgroundColor: ['#f59e0b', '#0ea5e9', '#3b82f6', '#16a34a', '#ef4444'],
                    borderRadius: 8,
                    maxBarThickness: 46
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { grid: { display: false }, ticks: { color: '#1e293b', font: { weight: '600' } } },
                    y: { beginAtZero: true, grid: { color: gridColor }, ticks: { stepSize: 1, color: tickColor } }
                }
            }
        });
    }

    // 4. Biểu đồ tròn tỷ lệ phương thức thanh toán (COD vs VietQR)
    const payCtx = document.getElementById('paymentMethodChart');
    if (payCtx) {
        if (chartPaymentMethod) chartPaymentMethod.destroy();
        let codCount = 0;
        let bankCount = 0;
        orders.forEach(o => {
            if ((o.paymentMethod || '').includes('COD')) codCount++;
            else bankCount++;
        });
        const hasAnyOrder = (codCount + bankCount) > 0;
        chartPaymentMethod = new Chart(payCtx, {
            type: 'doughnut',
            data: {
                labels: hasAnyOrder ? ['Thanh toán COD', 'Chuyển khoản VietQR'] : ['Chưa có đơn hàng'],
                datasets: [{
                    data: hasAnyOrder ? [codCount, bankCount] : [1],
                    backgroundColor: hasAnyOrder ? ['#f59e0b', '#0f4c3a'] : ['#e2e8f0'],
                    borderWidth: 2,
                    borderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                    legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true, pointStyle: 'circle', color: tickColor } }
                }
            }
        });
    }
}

function renderDashboardOperationalWidgets(inventory, orders, users, contacts) {
    // 1. Đơn hàng gần đây (5 đơn mới nhất)
    const recentEl = document.getElementById('dashRecentOrdersBody');
    if (recentEl) {
        const recent = orders.map((o, idx) => ({ ...o, origIdx: idx })).slice(-5).reverse();
        if (recent.length === 0) {
            recentEl.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">Chưa có đơn hàng nào được tạo.</td></tr>';
        } else {
            recentEl.innerHTML = recent.map(ord => {
                const code = ord.orderCode ? '#' + ord.orderCode : '#DH0' + (ord.origIdx + 1);
                const st = ord.orderStatus || ord.status || 'Chờ xác nhận';
                let badgeCls = 'bg-warning text-dark';
                if (st === 'Đang chuẩn bị') badgeCls = 'bg-info text-dark';
                else if (st === 'Đang giao hàng') badgeCls = 'bg-primary';
                else if (st === 'Hoàn tất') badgeCls = 'bg-success';
                else if (st === 'Đã hủy') badgeCls = 'bg-danger';
                else if (st === 'Đã trả hàng') badgeCls = 'bg-secondary';
                return `
                    <tr>
                        <td class="fw-bold text-success text-nowrap">${code}</td>
                        <td>
                            <div class="fw-semibold text-dark text-truncate" style="max-width: 150px;">${ord.customerName || 'Khách hàng'}</div>
                            <div class="text-muted" style="font-size: 11px;">${(ord.paymentMethod || '').includes('COD') ? 'COD' : 'VietQR'}</div>
                        </td>
                        <td class="fw-bold text-danger text-nowrap">${(parseInt(ord.total) || 0).toLocaleString('vi-VN')}đ</td>
                        <td><span class="badge ${badgeCls}">${st}</span></td>
                        <td class="text-end"><button type="button" class="btn btn-outline-secondary btn-sm py-0 px-2" style="font-size: 11px;" onclick="openOrderDetailModal(${ord.origIdx})">Xem</button></td>
                    </tr>
                `;
            }).join('');
        }
    }

    // 2. Cảnh báo tồn kho (5 sản phẩm tồn thấp nhất)
    const lowEl = document.getElementById('dashLowStockList');
    if (lowEl) {
        const lowest = inventory.slice().sort((a, b) => (parseInt(a.stock) || 0) - (parseInt(b.stock) || 0)).slice(0, 5);
        lowEl.innerHTML = lowest.map(p => {
            const st = parseInt(p.stock) || 0;
            const badge = st === 0
                ? '<span class="badge bg-danger">Hết hàng</span>'
                : (st <= 10 ? `<span class="badge bg-warning text-dark">Còn ${st}</span>` : `<span class="badge bg-success-subtle text-success">Còn ${st}</span>`);
            return `
                <div class="d-flex align-items-center justify-content-between gap-2 p-2 rounded-3 bg-light border" style="overflow: hidden; width: 100%;">
                    <div class="d-flex align-items-center gap-2 flex-grow-1 overflow-hidden" style="min-width: 0;">
                        <img src="${p.img}" width="36" height="36" class="rounded border bg-white flex-shrink-0" style="object-fit: contain;">
                        <div class="flex-grow-1 overflow-hidden" style="min-width: 0;">
                            <div class="small fw-semibold text-dark text-truncate" title="${p.name}">${p.name}</div>
                            <div class="text-muted text-truncate" style="font-size: 11px;">${p.id} · Đã bán ${p.sold || 0}</div>
                        </div>
                    </div>
                    <div class="d-flex align-items-center gap-1 flex-shrink-0">
                        ${badge}
                        <button type="button" class="btn btn-outline-success btn-sm py-0 px-2 fw-semibold text-nowrap" style="font-size: 11px;" onclick="openRestockModal('${p.id}')">+ Nhập</button>
                    </div>
                </div>
            `;
        }).join('');
    }

    // 3. Top 5 khách hàng chi tiêu cao nhất
    const topCusEl = document.getElementById('dashTopCustomersBody');
    if (topCusEl) {
        const map = {};
        orders.forEach(o => {
            const st = o.orderStatus || o.status || '';
            if (st === 'Đã hủy' || st === 'Đã trả hàng') return;
            const key = (o.userEmail || o.email || o.phone || o.customerName || 'guest').toLowerCase();
            if (!map[key]) map[key] = { name: o.customerName || 'Khách hàng', email: o.email || o.userEmail || '', count: 0, spent: 0 };
            map[key].count += 1;
            map[key].spent += (parseInt(o.total) || 0);
        });
        const ranked = Object.values(map).sort((a, b) => b.spent - a.spent).slice(0, 5);
        if (ranked.length === 0) {
            topCusEl.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-4">Chưa có dữ liệu chi tiêu khách hàng.</td></tr>';
        } else {
            topCusEl.innerHTML = ranked.map((c, idx) => `
                <tr>
                    <td><span class="badge ${idx === 0 ? 'bg-warning text-dark' : 'bg-light text-dark border'}">${idx + 1}</span></td>
                    <td>
                        <div class="fw-semibold text-dark">${c.name}</div>
                        <div class="text-muted" style="font-size: 11px;">${c.email}</div>
                    </td>
                    <td class="text-center fw-bold text-primary">${c.count}</td>
                    <td class="text-end fw-bold text-success text-nowrap">${c.spent.toLocaleString('vi-VN')}đ</td>
                </tr>
            `).join('');
        }
    }

    // 4. Hiệu quả mã giảm giá & Top 5 danh mục nổi bật
    const voucherEl = document.getElementById('dashVoucherStatsList');
    if (voucherEl) {
        const usage = {};
        orders.forEach(o => {
            if (o.voucherCode) {
                const code = String(o.voucherCode).toUpperCase();
                usage[code] = (usage[code] || 0) + 1;
            }
        });
        const codes = (typeof VOUCHERS_LIST !== 'undefined' ? VOUCHERS_LIST.map(v => v.code) : ['SUCKHOE10', 'NEWUSER30', 'FREESHIP30', 'GIAM50K', 'VIP100K']);
        voucherEl.innerHTML = codes.map(code => `
            <div class="px-2 py-1 rounded-3 bg-light border small">
                <strong class="text-success">${code}</strong>
                <span class="text-muted ms-1">(${usage[code] || 0} lượt)</span>
            </div>
        `).join('');
    }

    const topCatEl = document.getElementById('dashTopCategoriesList');
    if (topCatEl) {
        const catRev = {};
        inventory.forEach(p => {
            const cat = p.category || 'Khác';
            const estRev = (parseInt(p.sold) || 0) * (parseInt(p.price) || 0);
            catRev[cat] = (catRev[cat] || 0) + estRev;
        });
        const top5Cats = Object.entries(catRev).sort((a, b) => b[1] - a[1]).slice(0, 5);
        const maxVal = Math.max(1, top5Cats[0]?.[1] || 1);
        topCatEl.innerHTML = top5Cats.map(([cat, val]) => {
            const pct = Math.max(6, Math.round((val / maxVal) * 100));
            return `
                <div>
                    <div class="d-flex justify-content-between small mb-1">
                        <span class="fw-semibold text-dark text-truncate me-2">${cat}</span>
                        <span class="fw-bold text-success text-nowrap">${val.toLocaleString('vi-VN')}đ</span>
                    </div>
                    <div class="progress" style="height: 6px;">
                        <div class="progress-bar bg-success" style="width: ${pct}%;"></div>
                    </div>
                </div>
            `;
        }).join('');
    }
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
        invTbody.innerHTML = `<tr><td colspan="10" class="text-center text-muted py-4 small">Không có sản phẩm nào phù hợp với bộ lọc hiện tại.</td></tr>`;
    } else {
        pageItems.forEach(item => {
            const ratingInfo = typeof getProductRatingSummary === 'function' ? getProductRatingSummary(item.id) : { count: 0, avg: 0 };
            const checked = selectedProdIds.has(item.id) ? 'checked' : '';
            let badge = item.stock > 10
                ? `<span class="badge bg-success-subtle text-success">Còn hàng</span>`
                : (item.stock > 0
                    ? `<span class="badge bg-warning-subtle text-warning">Sắp hết</span>`
                    : `<span class="badge bg-danger-subtle text-danger">Hết hàng</span>`);

            invTbody.innerHTML += `
                <tr>
                    <td><input type="checkbox" class="form-check-input prod-row-check" value="${item.id}" ${checked} onchange="toggleProductSelect('${item.id}', this.checked)"></td>
                    <td class="fw-bold text-nowrap">${item.id}</td>
                    <td><img src="${item.img}" width="44" height="44" style="object-fit: contain;" class="rounded border bg-white p-1"></td>
                    <td>
                        <div class="fw-semibold text-dark">${item.name}</div>
                        <small class="text-muted">${item.brand || 'Chính hãng'} ${item.discountPercent ? '• Giảm ' + item.discountPercent + '%' : ''}</small>
                    </td>
                    <td><span class="badge bg-light text-dark border">${item.category}</span></td>
                    <td class="fw-bold text-success text-nowrap">${(parseInt(item.price) || 0).toLocaleString('vi-VN')}<u>đ</u></td>
                    <td class="fw-bold text-center">${item.stock}</td>
                    <td class="text-center text-nowrap">
                        <div class="fw-bold text-primary">${item.sold || 0}</div>
                        <div class="text-muted" style="font-size: 11px;">${ratingInfo.count > 0 ? `<span class="text-warning">&#9733;</span> ${ratingInfo.avg} (${ratingInfo.count})` : 'Chưa ĐG'}</div>
                    </td>
                    <td>${badge}</td>
                    <td class="text-end text-nowrap">
                        <a href="chitiet.html?id=${encodeURIComponent(item.id)}" target="_blank" class="btn btn-sm btn-outline-secondary me-1" title="Xem trên cửa hàng"><i class="bi bi-box-arrow-up-right"></i></a>
                        <button class="btn btn-sm btn-outline-primary fw-semibold me-1" onclick="openEditModal('${item.id}')" title="Sửa thông tin"><i class="bi bi-pencil-square"></i></button>
                        <button class="btn btn-sm btn-outline-success fw-semibold me-1" onclick="openRestockModal('${item.id}')" title="Nhập kho"><i class="bi bi-plus-circle"></i></button>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteProduct('${item.id}')" title="Xóa sản phẩm"><i class="bi bi-trash"></i></button>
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
        ordTbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4 small">Không có đơn hàng nào phù hợp với bộ lọc hiện tại.</td></tr>`;
    }

    visibleOrders.forEach(ord => {
        const i = ord.origIdx;
        const isCod = (ord.paymentMethod || '').includes('COD');
        const payStatus = ord.paymentStatus || (ord.status === 'Đã thanh toán' ? 'Đã thanh toán' : (isCod ? 'Chưa thanh toán' : 'Chờ xác nhận CK'));
        const ordStatus = ord.orderStatus || (ord.status === 'Đã thanh toán' ? 'Hoàn tất' : 'Chờ xác nhận');

        let payBadge = `<span class="badge bg-warning text-dark">${payStatus}</span>`;
        if (payStatus === 'Đã thanh toán') payBadge = `<span class="badge bg-success">Đã thanh toán</span>`;
        else if (payStatus === 'Đã hoàn tiền' || payStatus === 'Đã hủy') payBadge = `<span class="badge bg-secondary">${payStatus}</span>`;

        let ordBadge = `<span class="badge bg-warning text-dark">${ordStatus}</span>`;
        if (ordStatus === 'Đang chuẩn bị') ordBadge = `<span class="badge bg-info text-dark">Đang chuẩn bị</span>`;
        else if (ordStatus === 'Đang giao hàng') ordBadge = `<span class="badge bg-primary">Đang giao hàng</span>`;
        else if (ordStatus === 'Hoàn tất') ordBadge = `<span class="badge bg-success">Hoàn tất</span>`;
        else if (ordStatus === 'Đã hủy') ordBadge = `<span class="badge bg-danger">Đã hủy</span>`;
        else if (ordStatus === 'Đã trả hàng') ordBadge = `<span class="badge bg-secondary">Đã trả hàng</span>`;

        let primaryAction = '';
        if (ordStatus === 'Chờ xác nhận') {
            primaryAction = isCod
                ? `<button class="btn btn-sm btn-success fw-semibold" onclick="updateOrderFlow(${i}, 'approve_cod')"><i class="bi bi-check2-circle"></i> Duyệt đơn</button>`
                : `<button class="btn btn-sm btn-success fw-semibold" onclick="updateOrderFlow(${i}, 'approve_bank')"><i class="bi bi-check2-circle"></i> Duyệt tiền &amp; đơn</button>`;
        } else if (ordStatus === 'Đang chuẩn bị') {
            primaryAction = `<button class="btn btn-sm btn-primary fw-semibold" onclick="openShipOrderModal(${i})"><i class="bi bi-truck"></i> Giao vận chuyển</button>`;
        } else if (ordStatus === 'Đang giao hàng') {
            primaryAction = `<button class="btn btn-sm btn-success fw-semibold" onclick="updateOrderFlow(${i}, 'complete')"><i class="bi bi-box-seam"></i> Xác nhận đã giao</button>`;
        }

        const contactHtml = `
            <div class="fw-semibold">${ord.customerName || 'Khách hàng'}</div>
            ${ord.phone ? `<div class="small text-muted">${ord.phone}</div>` : ''}
            ${ord.trackingCode ? `<div class="small text-success fw-semibold">Vận đơn: ${ord.trackingCode}</div>` : ''}
        `;

        let prodSummaryHtml = '';
        if (Array.isArray(ord.items) && ord.items.length > 0) {
            const first = ord.items[0];
            const totalBox = ord.items.reduce((s, it) => s + (parseInt(it.qty) || 1), 0);
            const moreCount = ord.items.length - 1;
            prodSummaryHtml = `
                <div class="small fw-semibold text-dark" style="max-width: 260px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;" title="${ord.productName || ''}">${first.name} (x${first.qty || 1})</div>
                ${moreCount > 0 ? `<span class="badge bg-light text-success border mt-1" style="font-size: 11px;">+ ${moreCount} sản phẩm khác (tổng ${totalBox} hộp)</span>` : ''}
            `;
        } else {
            prodSummaryHtml = `<div class="small text-dark" style="max-width: 260px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;" title="${ord.productName || ''}">${ord.productName || ''}</div>`;
        }

        ordTbody.innerHTML += `
            <tr>
                <td>
                    <button type="button" class="btn btn-link p-0 fw-bold text-success text-decoration-none" onclick="openOrderDetailModal(${i})">${ord.code}</button>
                    <div class="text-muted" style="font-size: 11px;">${ord.createdAt || ''}</div>
                </td>
                <td>${contactHtml}</td>
                <td>${prodSummaryHtml}</td>
                <td class="fw-bold text-danger text-nowrap">${(parseInt(ord.total) || 0).toLocaleString('vi-VN')}<u>đ</u></td>
                <td>
                    ${payBadge}
                    <div class="text-muted" style="font-size: 11px;">${isCod ? 'COD' : 'Chuyển khoản'}</div>
                </td>
                <td>${ordBadge}</td>
                <td class="text-end text-nowrap">
                    ${primaryAction}
                    <button class="btn btn-sm btn-outline-secondary ms-1" onclick="openOrderDetailModal(${i})" title="Xem chi tiết"><i class="bi bi-eye"></i></button>
                    <button class="btn btn-sm btn-outline-dark ms-1" onclick="printOrderInvoice(${i})" title="In phiếu giao hàng"><i class="bi bi-printer"></i></button>
                </td>
            </tr>
        `;
    });

    // ===== 3. KHÁCH HÀNG & PHÂN HẠNG =====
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
        const tier = (st.spent >= 2000000 || st.count >= 3) ? 'VIP' : (st.count >= 1 ? 'Thân thiết' : 'Khách mới');
        return { ...u, origIdx: idx, orderCount: st.count, totalSpent: st.spent, tier };
    });
    if (document.getElementById('userSumTotal')) document.getElementById('userSumTotal').textContent = allDecoratedUsers.length;
    if (document.getElementById('userSumBuyers')) document.getElementById('userSumBuyers').textContent = allDecoratedUsers.filter(u => u.orderCount > 0).length;
    if (document.getElementById('userSumVip')) document.getElementById('userSumVip').textContent = allDecoratedUsers.filter(u => u.tier === 'VIP').length;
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
        usrTbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted py-4 small">Không có khách hàng nào phù hợp.</td></tr>`;
    } else {
        decoratedUsers.forEach((u, i) => {
            const tierCls = u.tier === 'VIP' ? 'tier-vip' : (u.tier === 'Thân thiết' ? 'tier-loyal' : 'tier-new');
            usrTbody.innerHTML += `
                <tr>
                    <td>${i + 1}</td>
                    <td class="fw-semibold">${u.username}</td>
                    <td>${u.email}</td>
                    <td><span class="badge ${tierCls}">${u.tier}</span></td>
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

    // ===== 5. TỔNG QUAN KPI & TO-DO BAR =====
    document.getElementById('statRevenue').innerHTML = revenue.toLocaleString('vi-VN') + ' <u>đ</u>';
    document.getElementById('statPendingOrders').textContent = pending;
    document.getElementById('statTotalStock').textContent = totalStock;
    document.getElementById('statTotalSoldCount').textContent = totalSold;

    const validOrdersCount = orders.filter(o => {
        const st = o.orderStatus || o.status || '';
        return st !== 'Đã hủy' && st !== 'Đã trả hàng';
    }).length;
    const aov = validOrdersCount > 0 ? Math.round(revenue / validOrdersCount) : 0;
    const lowStockCount = inventory.filter(p => (parseInt(p.stock) || 0) <= 10).length;
    const unreadContactsCount = contacts.filter(c => !c.resolved).length;
    const completeRate = orders.length > 0 ? Math.round((done / orders.length) * 100) : 0;

    const dashDateEl = document.getElementById('dashDateLabel');
    if (dashDateEl) dashDateEl.textContent = 'Cập nhật lúc ' + new Date().toLocaleString('vi-VN') + ' · Hệ thống quản trị An Tâm Mart';
    if (document.getElementById('statAov')) document.getElementById('statAov').textContent = aov.toLocaleString('vi-VN') + 'đ';
    if (document.getElementById('statTotalOrders')) document.getElementById('statTotalOrders').textContent = orders.length;
    if (document.getElementById('statDoneOrders')) document.getElementById('statDoneOrders').textContent = done;
    if (document.getElementById('statCompleteRate')) document.getElementById('statCompleteRate').textContent = completeRate + '%';
    if (document.getElementById('statTotalProducts')) document.getElementById('statTotalProducts').textContent = inventory.length;
    if (document.getElementById('statLowStockCount')) document.getElementById('statLowStockCount').textContent = lowStockCount;
    if (document.getElementById('statTotalUsers')) document.getElementById('statTotalUsers').textContent = users.length;
    if (document.getElementById('statUnreadContacts')) document.getElementById('statUnreadContacts').textContent = unreadContactsCount;

    if (document.getElementById('todoPendingCount')) document.getElementById('todoPendingCount').textContent = pending;
    if (document.getElementById('todoPackingCount')) document.getElementById('todoPackingCount').textContent = packing;
    if (document.getElementById('todoLowStockCount')) document.getElementById('todoLowStockCount').textContent = lowStockCount;
    if (document.getElementById('todoUnreadContactsCount')) document.getElementById('todoUnreadContactsCount').textContent = unreadContactsCount;

    const newIdInput = document.getElementById('newProdId');
    if (newIdInput && !newIdInput.value.trim()) newIdInput.value = getNextAvailableProdId();

    renderAdminReviews();
    updateNewProductLivePreview();
    renderDashboardCharts(inventory, orders);
    renderDashboardOperationalWidgets(inventory, orders, users, contacts);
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
        returnPolicy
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

    const itemsRows = Array.isArray(ord.items) && ord.items.length > 0
        ? ord.items.map(it => `
            <tr>
                <td><img src="${it.img}" width="40" height="40" style="object-fit:contain;" class="rounded border me-2">${it.name}</td>
                <td class="text-center">${it.qty}</td>
                <td class="text-end">${(parseInt(it.price) || 0).toLocaleString('vi-VN')}đ</td>
                <td class="text-end fw-bold">${((parseInt(it.price) || 0) * (parseInt(it.qty) || 1)).toLocaleString('vi-VN')}đ</td>
            </tr>`).join('')
        : `<tr><td colspan="4">${ord.productName}</td></tr>`;

    const logs = Array.isArray(ord.timeline) && ord.timeline.length > 0
        ? ord.timeline
        : [{ time: ord.createdAt || '', title: ordStatus, note: 'Đơn hàng được tạo trên hệ thống.' }];

    document.getElementById('orderDetailBody').innerHTML = `
        <div class="row g-3 mb-3 small">
            <div class="col-md-6">
                <div class="p-3 rounded-3 bg-light border h-100">
                    <div class="fw-bold text-success mb-2">Thông tin người nhận</div>
                    <div><strong>${ord.customerName || 'Khách hàng'}</strong></div>
                    <div class="text-muted">SĐT: ${ord.phone || 'Chưa có'}</div>
                    ${ord.email ? `<div class="text-muted">Email: ${ord.email}</div>` : ''}
                    <div class="text-muted mt-1">Địa chỉ: ${ord.address || 'Chưa có'}</div>
                    ${ord.note ? `<div class="text-primary mt-1">Ghi chú khách: ${ord.note}</div>` : ''}
                </div>
            </div>
            <div class="col-md-6">
                <div class="p-3 rounded-3 bg-light border h-100">
                    <div class="fw-bold text-success mb-2">Trạng thái và Vận chuyển</div>
                    <div>Trạng thái đơn: <strong>${ordStatus}</strong></div>
                    <div>Thanh toán: <strong>${payStatus}</strong> (${ord.paymentMethod})</div>
                    ${ord.voucherCode ? `<div>Mã giảm giá: <strong class="text-success">${ord.voucherCode}</strong></div>` : ''}
                    ${ord.trackingCode ? `<div class="mt-1">Vận chuyển: <strong>${ord.carrier}</strong> — <strong class="text-success">${ord.trackingCode}</strong></div>` : ''}
                    ${ord.cancelReason ? `<div class="text-danger mt-1">Lý do: ${ord.cancelReason}</div>` : ''}
                </div>
            </div>
        </div>

        <div class="table-responsive mb-3">
            <table class="table table-sm table-bordered align-middle small mb-0">
                <thead class="table-light">
                    <tr><th>Sản phẩm</th><th class="text-center">SL</th><th class="text-end">Đơn giá</th><th class="text-end">Thành tiền</th></tr>
                </thead>
                <tbody>${itemsRows}</tbody>
                <tfoot>
                    <tr><td colspan="3" class="text-end fw-bold">Tổng thanh toán</td><td class="text-end fw-bold text-danger fs-6">${(parseInt(ord.total) || 0).toLocaleString('vi-VN')}đ</td></tr>
                </tfoot>
            </table>
        </div>

        <div class="p-3 rounded-3 border bg-light">
            <div class="fw-bold small text-dark mb-2">Lịch sử xử lý đơn hàng</div>
            ${logs.slice().reverse().map(l => `
                <div class="small mb-2 pb-2 border-bottom">
                    <div class="fw-semibold text-success">${l.title} <span class="text-muted fw-normal" style="font-size:11px;">(${l.time})</span></div>
                    <div class="text-secondary" style="font-size:12px;">${l.note || ''}</div>
                </div>
            `).join('')}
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
