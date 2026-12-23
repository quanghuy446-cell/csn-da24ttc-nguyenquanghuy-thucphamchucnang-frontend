let pendingCancelOrderIdx = -1;
let cancelModalInstance = null;
let timelineModalInstance = null;
let currentStatusFilter = 'all';

function setCustomerOrderFilter(status, btn) {
    currentStatusFilter = status;
    document.querySelectorAll('#customerOrderTabs button').forEach(b => {
        b.className = 'btn btn-sm btn-outline-secondary fw-semibold';
    });
    if (btn) btn.className = 'btn btn-sm btn-success fw-semibold';
    renderOrders(document.getElementById('orderLookupInput').value);
}

function renderOrders(keyword = '') {
    const container = document.getElementById('ordersListContainer');
    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    const userRole = localStorage.getItem('userRole');
    const currentUserEmail = getCurrentUserEmail();
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    const kw = keyword.trim().toLowerCase();

    let indexed = orders.map((ord, idx) => ({ ...ord, origIdx: idx, code: ord.orderCode ? '#' + ord.orderCode : '#DH0' + (idx + 1) }));

    if (!isLoggedIn && !kw) {
        container.innerHTML = `
            <div class="bg-white p-5 rounded border text-center">
                <h5 class="text-dark fw-bold mb-2">Vui lòng đăng nhập để xem đơn hàng của bạn</h5>
                <p class="small text-muted mb-3">Hoặc nhập chính xác mã đơn hàng / số điện thoại 10 số ở ô trên để tra cứu nhanh.</p>
                <a href="${getLoginUrlWithRedirect()}" class="btn btn-success btn-sm fw-bold px-4">Đăng nhập ngay</a>
            </div>
        `;
        return;
    }

    if (isLoggedIn && userRole !== 'admin') {
        indexed = indexed.filter(o => {
            const owner = (o.userEmail || o.email || '').trim().toLowerCase();
            return owner === currentUserEmail;
        });
    }

    let filtered = [];
    if (!kw) {
        filtered = indexed;
    } else if (!isLoggedIn) {
        const cleanKw = kw.replace(/^#/, '').trim();
        const isExactPhone = /^0\d{9}$/.test(cleanKw);
        filtered = indexed.filter(o => {
            const codeClean = o.code.replace(/^#/, '').toLowerCase();
            const trackClean = (o.trackingCode || '').trim().toLowerCase();
            const phoneClean = (o.phone || '').trim().toLowerCase();
            if (isExactPhone) return phoneClean === cleanKw;
            return codeClean === cleanKw || (trackClean && trackClean === cleanKw);
        });
    } else {
        filtered = indexed.filter(o =>
            o.code.toLowerCase().includes(kw) ||
            (o.phone || '').toLowerCase().includes(kw) ||
            (o.trackingCode || '').toLowerCase().includes(kw) ||
            (o.customerName || '').toLowerCase().includes(kw) ||
            (o.productName || '').toLowerCase().includes(kw)
        );
    }

    if (currentStatusFilter !== 'all') {
        filtered = filtered.filter(o => {
            const st = o.orderStatus || (o.status === 'Đã thanh toán' ? 'Hoàn tất' : 'Chờ xác nhận');
            if (currentStatusFilter === 'closed') return st === 'Đã hủy' || st === 'Đã trả hàng';
            return st === currentStatusFilter;
        });
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="bg-white p-5 rounded border text-center">
                <h5 class="text-muted mb-2">Không có đơn hàng nào ở mục này</h5>
                <p class="small text-muted mb-3">Bạn có thể chọn tab trạng thái khác hoặc tiếp tục mua sắm.</p>
                <a href="sanpham.html" class="btn btn-success btn-sm fw-bold">Mua sắm ngay</a>
            </div>
        `;
        return;
    }

    container.innerHTML = filtered.slice().reverse().map(ord => {
        const isCod = (ord.paymentMethod || '').includes('COD');
        const payStatus = ord.paymentStatus || (ord.status === 'Đã thanh toán' ? 'Đã thanh toán' : (isCod ? 'Chưa thanh toán' : 'Chờ xác nhận CK'));
        const ordStatus = ord.orderStatus || (ord.status === 'Đã thanh toán' ? 'Hoàn tất' : 'Chờ xác nhận');
        const isClosed = ordStatus === 'Đã hủy' || ordStatus === 'Đã trả hàng';
        const canCancel = ordStatus === 'Chờ xác nhận';

        let progressWidth = '15%';
        if (ordStatus === 'Đang chuẩn bị') progressWidth = '42%';
        else if (ordStatus === 'Đang giao hàng') progressWidth = '72%';
        else if (ordStatus === 'Hoàn tất') progressWidth = '100%';

        const shippingInfoHtml = ord.trackingCode
            ? `<div class="small mt-2 p-2 rounded bg-light border d-inline-block">Đơn vị vận chuyển: <strong>${ord.carrier || 'Giao hàng tiêu chuẩn'}</strong> • Mã vận đơn: <strong class="text-success">${ord.trackingCode}</strong></div>`
            : '';

        const progressHtml = isClosed
            ? `<div class="alert alert-secondary py-2 px-3 small mb-0 mt-3">Trạng thái: <strong>${ordStatus}</strong> (${payStatus})${ord.cancelReason ? ' — Lý do: ' + ord.cancelReason : ''}</div>`
            : `
                <div class="mt-3 pt-3 border-top">
                    <div class="d-flex justify-content-between small fw-semibold mb-1">
                        <span class="${ordStatus === 'Chờ xác nhận' ? 'text-success' : 'text-muted'}">1. Chờ xác nhận</span>
                        <span class="${ordStatus === 'Đang chuẩn bị' ? 'text-success' : 'text-muted'}">2. Đang chuẩn bị</span>
                        <span class="${ordStatus === 'Đang giao hàng' ? 'text-success' : 'text-muted'}">3. Đang giao hàng</span>
                        <span class="${ordStatus === 'Hoàn tất' ? 'text-success' : 'text-muted'}">4. Hoàn tất</span>
                    </div>
                    <div class="progress" style="height: 8px;">
                        <div class="progress-bar bg-success" role="progressbar" style="width: ${progressWidth};"></div>
                    </div>
                </div>
            `;

        const cancelBtnHtml = canCancel
            ? `<button type="button" class="btn btn-outline-danger btn-sm fw-semibold" onclick="openCancelOrderModal(${ord.origIdx}, '${ord.code}')">Hủy đơn hàng</button>`
            : '';
        const reorderBtnHtml = (userRole !== 'admin' && Array.isArray(ord.items) && ord.items.length > 0)
            ? `<button type="button" class="btn btn-success btn-sm fw-semibold" onclick="reorderItems(${ord.origIdx})">Mua lại</button>`
            : '';

        let itemsListHtml = `<div class="small fw-semibold text-dark">${ord.productName || ''}</div>`;
        if (Array.isArray(ord.items) && ord.items.length > 0) {
            itemsListHtml = `
                <div class="d-flex flex-column gap-2 mt-2">
                    ${ord.items.map(it => {
                        const q = parseInt(it.qty) || 1;
                        const unitPrice = parseInt(it.price) || 0;
                        const detailHref = it.id ? `chitiet.html?id=${encodeURIComponent(it.id)}` : 'sanpham.html';
                        return `
                            <div class="d-flex align-items-center justify-content-between gap-2 p-2 rounded-2 bg-light border">
                                <div class="d-flex align-items-center gap-2 min-w-0">
                                    ${it.img ? `<img src="${it.img}" alt="${it.name}" class="rounded border bg-white p-1 flex-shrink-0" style="width: 40px; height: 40px; object-fit: contain;">` : ''}
                                    <div class="min-w-0">
                                        <a href="${detailHref}" class="fw-semibold text-dark text-decoration-none d-block text-truncate" style="font-size: 0.85rem;" title="${it.name}">${it.name}</a>
                                        <span class="text-muted" style="font-size: 0.78rem;">Số lượng: <strong>x${q}</strong>${unitPrice > 0 ? ` · ${unitPrice.toLocaleString('vi-VN')}đ` : ''}</span>
                                    </div>
                                </div>
                                ${unitPrice > 0 ? `<span class="fw-bold text-dark text-nowrap" style="font-size: 0.85rem;">${(unitPrice * q).toLocaleString('vi-VN')}đ</span>` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        }

        return `
            <div class="bg-white p-4 rounded-3 border">
                <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 border-bottom pb-2 mb-3">
                    <div>
                        <span class="fw-bold text-success fs-5 me-2">${ord.code}</span>
                        <span class="badge bg-light text-dark border">${ord.paymentMethod}</span>
                        ${ord.createdAt ? `<span class="small text-muted ms-2">${ord.createdAt}</span>` : ''}
                    </div>
                    <div class="d-flex flex-wrap align-items-center gap-2">
                        <span class="badge ${payStatus === 'Đã thanh toán' ? 'bg-success' : 'bg-warning text-dark'}">${payStatus}</span>
                        <button type="button" class="btn btn-outline-success btn-sm fw-semibold" onclick="openOrderTimeline(${ord.origIdx}, '${ord.code}')">Xem hành trình</button>
                        ${reorderBtnHtml}
                        ${cancelBtnHtml}
                    </div>
                </div>
                <div class="row g-3 small">
                    <div class="col-md-5">
                        <div><span class="text-muted">Người nhận:</span> <strong>${ord.customerName}</strong> ${ord.phone ? '• ' + ord.phone : ''}</div>
                        ${ord.address ? `<div class="text-muted mt-1">Địa chỉ: <span class="text-dark">${ord.address}</span></div>` : ''}
                        ${ord.note ? `<div class="text-muted mt-1">Ghi chú: <span class="text-dark">${ord.note}</span></div>` : ''}
                        ${shippingInfoHtml}
                        ${ord.voucherCode ? `<div class="text-success mt-2">Mã giảm giá đã dùng: <strong>${ord.voucherCode}</strong></div>` : ''}
                        <div class="mt-2"><span class="text-muted">Tổng thanh toán:</span> <strong class="text-danger fs-6">${(parseInt(ord.total) || 0).toLocaleString('vi-VN')}đ</strong></div>
                    </div>
                    <div class="col-md-7">
                        <div class="text-muted fw-semibold">Sản phẩm đã đặt (${Array.isArray(ord.items) ? ord.items.reduce((s, it) => s + (parseInt(it.qty) || 1), 0) : (ord.qty || 1)})</div>
                        ${itemsListHtml}
                    </div>
                </div>
                ${progressHtml}
            </div>
        `;
    }).join('');
}

function openOrderTimeline(origIdx, orderCode) {
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    const ord = orders[origIdx];
    if (!ord) return;

    document.getElementById('timelineOrderCode').textContent = orderCode;
    const logs = Array.isArray(ord.timeline) && ord.timeline.length > 0
        ? ord.timeline
        : [{ time: ord.createdAt || 'Gần đây', title: ord.orderStatus || 'Đặt hàng thành công', note: 'Đơn hàng đã được ghi nhận trên hệ thống.' }];

    document.getElementById('orderTimelineBody').innerHTML = `
        <div class="d-flex flex-column gap-3">
            ${logs.slice().reverse().map((step, i) => `
                <div class="d-flex gap-3">
                    <div class="pt-1">
                        <span class="d-inline-block rounded-circle ${i === 0 ? 'bg-success' : 'bg-secondary'}" style="width: 10px; height: 10px;"></span>
                    </div>
                    <div>
                        <div class="fw-bold small ${i === 0 ? 'text-success' : 'text-dark'}">${step.title}</div>
                        <div class="small text-secondary">${step.note || ''}</div>
                        <div class="text-muted" style="font-size: 11px;">${step.time}</div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
    if (!timelineModalInstance) {
        timelineModalInstance = new bootstrap.Modal(document.getElementById('orderTimelineModal'));
    }
    timelineModalInstance.show();
}

function openCancelOrderModal(origIdx, orderCode) {
    pendingCancelOrderIdx = origIdx;
    document.getElementById('cancelOrderCodeLabel').textContent = orderCode;
    if (!cancelModalInstance) {
        cancelModalInstance = new bootstrap.Modal(document.getElementById('cancelOrderModal'));
    }
    cancelModalInstance.show();
}

function confirmCancelMyOrder() {
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    const ord = orders[pendingCancelOrderIdx];
    if (!ord) return;

    const ordStatus = ord.orderStatus || ord.status || 'Chờ xác nhận';
    if (ordStatus !== 'Chờ xác nhận') {
        showSiteToast('Đơn hàng đã được duyệt xử lý, không thể tự hủy.', true);
        if (cancelModalInstance) cancelModalInstance.hide();
        return;
    }

    if (Array.isArray(ord.items)) {
        const inventory = initInventoryCommon();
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

    const reason = document.getElementById('cancelReasonSelect').value;
    const wasPaid = ord.paymentStatus === 'Đã thanh toán' || ord.status === 'Đã thanh toán';
    ord.orderStatus = 'Đã hủy';
    ord.status = 'Đã hủy';
    ord.paymentStatus = wasPaid ? 'Đã hoàn tiền' : 'Đã hủy';
    ord.cancelReason = `Khách hàng hủy (${reason})`;
    if (!Array.isArray(ord.timeline)) ord.timeline = [];
    ord.timeline.push({
        time: new Date().toLocaleString('vi-VN'),
        title: 'Khách hàng đã hủy đơn',
        note: `Lý do: ${reason}. Tồn kho đã được hoàn lại.`
    });

    localStorage.setItem('ordersList', JSON.stringify(orders));
    if (cancelModalInstance) cancelModalInstance.hide();
    showSiteToast('Đã hủy đơn hàng thành công.');
    renderOrders(document.getElementById('orderLookupInput').value);
}

function reorderItems(origIdx) {
    if (typeof isAdminUser === 'function' && isAdminUser()) {
        showSiteToast('Tài khoản quản trị viên không thể thực hiện mua hàng.', true);
        return;
    }
    const orders = JSON.parse(localStorage.getItem('ordersList')) || [];
    const ord = orders[origIdx];
    if (!ord || !Array.isArray(ord.items) || ord.items.length === 0) return;
    const inventory = initInventoryCommon();
    let cartItems = getCartItems();
    let added = 0;
    ord.items.forEach(item => {
        const prod = inventory.find(p => p.id === item.id || p.name === item.name);
        if (!prod || (parseInt(prod.stock) || 0) <= 0) return;
        const wantQty = Math.min(parseInt(item.qty) || 1, parseInt(prod.stock) || 1);
        const idx = cartItems.findIndex(c => c.id === prod.id);
        if (idx !== -1) {
            cartItems[idx].qty = Math.min((parseInt(cartItems[idx].qty) || 0) + wantQty, parseInt(prod.stock));
        } else {
            cartItems.push({ id: prod.id, name: prod.name, price: parseInt(prod.price) || 0, qty: wantQty, img: prod.img });
        }
        added++;
    });
    if (added > 0) {
        saveCartItems(cartItems);
        renderCommonAuthHeader();
        showSiteToast('Đã thêm lại sản phẩm từ đơn hàng vào giỏ. Đang chuyển tới giỏ hàng...');
        setTimeout(() => { window.location.href = 'giohang.html'; }, 700);
    } else {
        showSiteToast('Các sản phẩm trong đơn này hiện đã hết hàng.', true);
    }
}

function searchOrders(e) {
    e.preventDefault();
    renderOrders(document.getElementById('orderLookupInput').value);
}

function resetOrderSearch() {
    document.getElementById('orderLookupInput').value = '';
    renderOrders('');
}

document.addEventListener('DOMContentLoaded', function() {
    const urlParams = new URLSearchParams(window.location.search);
    const codeParam = urlParams.get('code') || '';
    if (codeParam) document.getElementById('orderLookupInput').value = codeParam;
    renderOrders(codeParam);
});
