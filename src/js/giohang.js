const tbody = document.querySelector('#cartTable tbody');
const subTotalEl = document.getElementById('subTotal');
const finalTotalEl = document.getElementById('finalTotal');
const btnClearAll = document.getElementById('btnClearAll');
const cartContainer = document.getElementById('cartContainer');
let targetCartIdx = -1;
let reduceModalInstance = null;

function renderCart() {
    if (localStorage.getItem('isLoggedIn') !== 'true') {
        localStorage.setItem('cart_qty', 0);
        cartContainer.innerHTML = `
            <div class="col-12 text-center py-5 bg-white rounded border">
                <h5 class="text-dark fw-bold mb-2">Bạn chưa đăng nhập</h5>
                <p class="text-muted small mb-3">Vui lòng đăng nhập tài khoản để xem và quản lý giỏ hàng của bạn.</p>
                <a href="${getLoginUrlWithRedirect()}" class="btn btn-success fw-bold px-4">Đăng nhập ngay</a>
            </div>
        `;
        renderCommonAuthHeader();
        return;
    }
    if (typeof isAdminUser === 'function' && isAdminUser()) {
        localStorage.setItem('cart_qty', 0);
        cartContainer.innerHTML = `
            <div class="col-12 text-center py-5 bg-white rounded border">
                <h5 class="text-dark fw-bold mb-2">Tài khoản quản trị viên không sử dụng giỏ hàng</h5>
                <p class="text-muted small mb-3">Tài khoản quản trị chỉ dùng để quản lý sản phẩm, đơn hàng và khách hàng, không thực hiện đặt mua hàng.</p>
                <a href="quantri.html" class="btn btn-success fw-bold px-4">Về trang Quản trị</a>
            </div>
        `;
        renderCommonAuthHeader();
        return;
    }
    let cartItems = getCartItems();
    const inventory = initInventoryCommon();

    if (cartItems.length === 0) {
        localStorage.setItem('cart_qty', 0);
        cartContainer.innerHTML = `
            <div class="col-12 text-center py-5 bg-white rounded border">
                <h5 class="text-muted mb-3">Giỏ hàng của bạn đang trống</h5>
                <a href="sanpham.html" class="btn btn-success fw-bold">Quay lại mua sắm</a>
            </div>
        `;
        renderCommonAuthHeader();
        return;
    }

    tbody.innerHTML = '';
    let total = 0;

    cartItems.forEach((item, index) => {
        const matchedProd = inventory.find(p => p.id === item.id || p.name === item.name);
        const maxStock = matchedProd ? (parseInt(matchedProd.stock) || 0) : 999;
        let qty = parseInt(item.qty) || 1;
        if (maxStock > 0 && qty > maxStock) {
            qty = maxStock;
            cartItems[index].qty = qty;
        }
        const price = parseInt(item.price) || 0;
        const itemTotal = price * qty;
        total += itemTotal;

        tbody.innerHTML += `
            <tr data-index="${index}">
                <td>
                    <div class="d-flex align-items-center gap-2">
                        <img src="${item.img}" class="rounded border flex-shrink-0 bg-white p-1" style="width: 56px; height: 56px; object-fit: contain;" alt="${item.name}">
                        <div class="min-w-0">
                            <a href="chitiet.html?id=${encodeURIComponent(item.id)}" class="fw-semibold text-dark text-decoration-none d-block" style="line-height: 1.35;">${item.name}</a>
                            <small class="text-muted">Còn ${maxStock} hộp</small>
                        </div>
                    </div>
                </td>
                <td class="text-nowrap">${price.toLocaleString('vi-VN')}<u>đ</u></td>
                <td class="text-center">
                    <div class="input-group input-group-sm justify-content-center mx-auto" style="width: 108px;">
                        <button type="button" class="btn btn-outline-secondary fw-bold px-2" onclick="changeCartQty(${index}, -1)" title="Giảm 1" ${qty <= 1 ? 'disabled' : ''}>-</button>
                        <input type="text" class="form-control text-center fw-bold bg-white px-1" value="${qty}" readonly>
                        <button type="button" class="btn btn-outline-success fw-bold px-2" onclick="changeCartQty(${index}, 1)" title="Thêm 1">+</button>
                    </div>
                </td>
                <td class="fw-bold text-success text-nowrap item-total">${itemTotal.toLocaleString('vi-VN')}<u>đ</u></td>
                <td class="text-end text-nowrap">
                    <button type="button" class="btn btn-sm btn-outline-danger" onclick="deleteCartItem(${index})">Xóa</button>
                </td>
            </tr>
        `;
    });

    saveCartItems(cartItems);

    const baseShippingFee = (total > 0 && total < 500000) ? 30000 : 0;
    const savedCode = getAppliedVoucherCode();
    const discountRow = document.getElementById('discountRow');
    let discount = 0;
    let shippingDiscount = 0;

    if (savedCode) {
        const check = evaluateVoucher(savedCode, total, baseShippingFee);
        if (check.valid) {
            discount = check.discount;
            shippingDiscount = check.shippingDiscount;
        }
    }

    const voucherBoxEl = document.getElementById('cartVoucherBox');
    if (voucherBoxEl) {
        voucherBoxEl.innerHTML = renderVoucherSelectorBarHtml(
            total,
            baseShippingFee,
            `openCartVoucherPicker(${total}, ${baseShippingFee})`,
            `clearCartVoucher()`
        );
    }

    if (discountRow) {
        if (discount > 0) {
            discountRow.style.display = 'flex';
            document.getElementById('cartDiscountAmount').innerHTML = `-${discount.toLocaleString('vi-VN')}<u>đ</u>`;
        } else {
            discountRow.style.display = 'none';
        }
    }

    const afterDiscount = Math.max(0, total - discount);
    const shippingFee = Math.max(0, baseShippingFee - shippingDiscount);
    const grandTotal = afterDiscount + shippingFee;

    subTotalEl.innerHTML = total.toLocaleString('vi-VN') + '<u>đ</u>';
    const shipEl = document.getElementById('cartShippingFee');
    if (shipEl) {
        if (shippingFee === 0 && shippingDiscount > 0) {
            shipEl.innerHTML = `<span class="text-decoration-line-through text-muted small me-1">30.000đ</span>Miễn phí`;
            shipEl.className = 'text-success fw-bold';
        } else {
            shipEl.textContent = shippingFee === 0 ? 'Miễn phí' : shippingFee.toLocaleString('vi-VN') + 'đ';
            shipEl.className = shippingFee === 0 ? 'text-success fw-bold' : 'text-dark fw-bold';
        }
    }
    const barEl = document.getElementById('freeshipBar');
    const msgEl = document.getElementById('freeshipMsg');
    if (barEl && msgEl) {
        const pct = Math.min(100, Math.round((total / 500000) * 100));
        barEl.style.width = pct + '%';
        if (total >= 500000) {
            msgEl.innerHTML = '<span class="text-success">Bạn đã đủ điều kiện Miễn phí vận chuyển!</span>';
        } else {
            msgEl.innerHTML = `Mua thêm <strong class="text-success">${(500000 - total).toLocaleString('vi-VN')}đ</strong> để được Freeship`;
        }
    }
    finalTotalEl.innerHTML = grandTotal.toLocaleString('vi-VN') + '<u>đ</u>';
    renderCommonAuthHeader();
}

function changeCartQty(index, delta) {
    const cartItems = getCartItems();
    const item = cartItems[index];
    if (!item) return;

    const inventory = initInventoryCommon();
    const matchedProd = inventory.find(p => p.id === item.id || p.name === item.name);
    const maxStock = matchedProd ? (parseInt(matchedProd.stock) || 0) : 999;
    const currentQty = parseInt(item.qty) || 1;
    const nextQty = currentQty + delta;

    if (delta > 0 && nextQty > maxStock) {
        showSiteToast(`Kho chỉ còn ${maxStock} sản phẩm cho mặt hàng này.`, true);
        return;
    }
    if (nextQty <= 0) {
        cartItems.splice(index, 1);
        saveCartItems(cartItems);
        renderCart();
        showSiteToast('Đã xóa sản phẩm khỏi giỏ hàng.');
        return;
    }
    cartItems[index].qty = nextQty;
    saveCartItems(cartItems);
    renderCart();
}

function openReduceModal(index) {
    const cartItems = getCartItems();
    const item = cartItems[index];
    if (!item) return;

    targetCartIdx = index;
    const currentQty = parseInt(item.qty) || 1;
    document.getElementById('reduceProdName').textContent = item.name;
    document.getElementById('reduceCurrentQty').textContent = currentQty;
    const input = document.getElementById('reduceAmountInput');
    input.max = currentQty;
    input.value = 1;
    updateReducePreview(currentQty, 1);

    input.oninput = () => {
        let v = parseInt(input.value) || 0;
        if (v > currentQty) { v = currentQty; input.value = currentQty; }
        updateReducePreview(currentQty, v);
    };

    if (!reduceModalInstance) {
        reduceModalInstance = new bootstrap.Modal(document.getElementById('reduceQtyModal'));
    }
    reduceModalInstance.show();
}

function updateReducePreview(currentQty, removeQty) {
    const remain = Math.max(0, currentQty - removeQty);
    const el = document.getElementById('reducePreviewText');
    el.textContent = remain > 0
        ? `Sau khi bỏ bớt ${removeQty}, số lượng còn lại sẽ là ${remain} sản phẩm.`
        : 'Bỏ hết toàn bộ số lượng sẽ xóa sản phẩm này khỏi giỏ hàng.';
}

function confirmReduceQty() {
    const cartItems = getCartItems();
    const item = cartItems[targetCartIdx];
    if (!item) return;

    const currentQty = parseInt(item.qty) || 1;
    const removeQty = parseInt(document.getElementById('reduceAmountInput').value) || 0;

    if (removeQty < 1 || removeQty > currentQty) {
        showSiteToast(`Vui lòng nhập số lượng bỏ bớt từ 1 đến ${currentQty}.`, true);
        return;
    }

    if (removeQty >= currentQty) {
        cartItems.splice(targetCartIdx, 1);
        showSiteToast('Đã xóa sản phẩm khỏi giỏ hàng.');
    } else {
        cartItems[targetCartIdx].qty = currentQty - removeQty;
        showSiteToast(`Đã bỏ bớt ${removeQty} sản phẩm, còn lại ${cartItems[targetCartIdx].qty} sản phẩm.`);
    }

    saveCartItems(cartItems);
    if (reduceModalInstance) reduceModalInstance.hide();
    renderCart();
}

function deleteCartItem(index) {
    let cartItems = getCartItems();
    if (index < 0 || index >= cartItems.length) return;
    cartItems.splice(index, 1);
    saveCartItems(cartItems);
    renderCart();
    showSiteToast('Đã xóa sản phẩm khỏi giỏ hàng.');
}

function openCartVoucherPicker(subTotalVal, shipFeeVal) {
    openVoucherPickerModal(subTotalVal, shipFeeVal, renderCart);
}

function clearCartVoucher() {
    clearAppliedVoucherCode();
    renderCart();
    showSiteToast('Đã bỏ chọn mã giảm giá.');
}

btnClearAll.addEventListener('click', function() {
    if (getCartItems().length === 0) return;
    showSiteConfirm(
        'Xóa toàn bộ giỏ hàng',
        'Bạn có chắc muốn xóa tất cả sản phẩm đang có trong giỏ hàng không?',
        'Xóa toàn bộ',
        () => {
            clearCartItems();
            renderCart();
            showSiteToast('Đã xóa toàn bộ sản phẩm trong giỏ hàng.');
        }
    );
});

document.addEventListener('DOMContentLoaded', renderCart);
