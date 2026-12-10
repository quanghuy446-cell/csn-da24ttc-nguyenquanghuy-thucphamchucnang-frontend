function renderFavorites() {
    const grid = document.getElementById('favoritesGrid');
    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';

    if (!isLoggedIn) {
        grid.innerHTML = `
            <div class="col-12">
                <div class="bg-white p-5 rounded border text-center">
                    <h5 class="text-dark fw-bold mb-2">Vui lòng đăng nhập để xem danh sách yêu thích</h5>
                    <p class="small text-muted mb-3">Danh sách sản phẩm yêu thích được lưu riêng biệt theo từng tài khoản khách hàng.</p>
                    <a href="${getLoginUrlWithRedirect()}" class="btn btn-success btn-sm fw-bold px-4">Đăng nhập ngay</a>
                </div>
            </div>
        `;
        return;
    }

    const inventory = initInventoryCommon();
    const favIds = getFavorites();
    const favItems = inventory.filter(p => favIds.includes(p.id));
    const btnAddAll = document.getElementById('btnAddAllFavToCart');
    const btnClearAll = document.getElementById('btnClearAllFav');
    if (btnAddAll) btnAddAll.style.display = favItems.length > 0 ? 'inline-block' : 'none';
    if (btnClearAll) btnClearAll.style.display = favItems.length > 0 ? 'inline-block' : 'none';

    grid.innerHTML = '';
    if (favItems.length === 0) {
        grid.innerHTML = `
            <div class="col-12">
                <div class="bg-white p-5 rounded border text-center">
                    <h5 class="text-muted mb-2">Danh sách yêu thích của bạn đang trống</h5>
                    <p class="small text-muted mb-3">Nhấn vào biểu tượng trái tim trên sản phẩm để lưu vào danh sách yêu thích.</p>
                    <a href="sanpham.html" class="btn btn-success btn-sm fw-bold">Xem sản phẩm ngay</a>
                </div>
            </div>
        `;
        return;
    }

    grid.innerHTML = favItems.map(item => renderProductCardHtml(item, { colClass: 'col-md-3 col-sm-6', onFavCb: 'renderFavorites' })).join('');
}

function addAllFavoritesToCart() {
    const inventory = initInventoryCommon();
    const favIds = getFavorites();
    let addedCount = 0;
    favIds.forEach(id => {
        const prod = inventory.find(p => p.id === id);
        if (prod && (parseInt(prod.stock) || 0) > 0) {
            if (quickAddToCartCommon(id, null, { silent: true })) addedCount++;
        }
    });
    if (addedCount > 0) {
        showSiteToast(`Đã thêm ${addedCount} sản phẩm yêu thích vào giỏ hàng.`);
    } else {
        showSiteToast('Không có sản phẩm còn hàng nào để thêm vào giỏ.', true);
    }
}

function clearAllFavorites() {
    if (getFavorites().length === 0) return;
    showSiteConfirm(
        'Xóa danh sách yêu thích',
        'Bạn có chắc muốn bỏ yêu thích toàn bộ sản phẩm trong danh sách không?',
        'Xóa tất cả',
        () => {
            saveFavorites([]);
            renderFavorites();
            renderCommonAuthHeader();
            showSiteToast('Đã xóa toàn bộ danh sách yêu thích.');
        }
    );
}

document.addEventListener('DOMContentLoaded', renderFavorites);
