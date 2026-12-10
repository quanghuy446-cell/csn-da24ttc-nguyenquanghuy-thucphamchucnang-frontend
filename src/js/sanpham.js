let showAllBrands = false;

function toggleBrandList() {
    showAllBrands = !showAllBrands;
    const extraItems = document.querySelectorAll('.brand-extra-item');
    extraItems.forEach(el => el.classList.toggle('d-none', !showAllBrands));
    const btn = document.getElementById('btnToggleBrands');
    if (btn) {
        const extraCount = extraItems.length;
        btn.textContent = showAllBrands ? 'Thu gọn danh sách hãng' : `Xem thêm (+${extraCount} thương hiệu)`;
    }
}

function renderBrandFilters(products) {
    const container = document.getElementById('brandFilterContainer');
    const brandCounts = {};
    products.forEach(p => {
        const b = (p.brand || 'Chính hãng').trim();
        brandCounts[b] = (brandCounts[b] || 0) + 1;
    });
    const sortedBrands = Object.keys(brandCounts).sort((a, b) => brandCounts[b] - brandCounts[a] || a.localeCompare(b));
    const limit = 6;
    let html = '<div style="max-height: 220px; overflow-y: auto; padding-right: 4px;">';
    sortedBrands.forEach((b, idx) => {
        const isExtra = idx >= limit;
        html += `
            <div class="form-check mb-1 ${isExtra ? 'brand-extra-item d-none' : ''}">
                <input class="form-check-input brand-checkbox" type="checkbox" value="${b}" id="brand_${idx}" onchange="applyFilters()">
                <label class="form-check-label small" for="brand_${idx}">${b} <span class="text-muted">(${brandCounts[b]})</span></label>
            </div>
        `;
    });
    html += '</div>';
    if (sortedBrands.length > limit) {
        html += `<button type="button" id="btnToggleBrands" class="btn btn-link btn-sm text-success p-0 mt-1 text-decoration-none fw-semibold" onclick="toggleBrandList()">Xem thêm (+${sortedBrands.length - limit} thương hiệu)</button>`;
    }
    container.innerHTML = html;
}

function onPresetPriceChange() {
    document.getElementById('filterMinPrice').value = '';
    document.getElementById('filterMaxPrice').value = '';
    applyFilters();
}

function applyCustomPriceRange() {
    const minVal = parseInt(document.getElementById('filterMinPrice').value);
    const maxVal = parseInt(document.getElementById('filterMaxPrice').value);
    if ((!isNaN(minVal) && minVal < 0) || (!isNaN(maxVal) && maxVal < 0)) {
        showSiteToast('Giá lọc không được là số âm.', true);
        return;
    }
    if (!isNaN(minVal) && !isNaN(maxVal) && minVal > maxVal) {
        showSiteToast('Giá tối thiểu không được lớn hơn giá tối đa.', true);
        return;
    }
    document.getElementById('priceAll').checked = true;
    applyFilters();
}

function renderActiveFilterChips(chips) {
    const bar = document.getElementById('activeFiltersBar');
    if (!bar) return;
    if (chips.length === 0) {
        bar.style.setProperty('display', 'none', 'important');
        bar.innerHTML = '';
        return;
    }
    bar.style.setProperty('display', 'flex', 'important');
    bar.innerHTML = `<span class="small text-muted fw-semibold">Đang lọc:</span>` +
        chips.map(ch => `
            <span class="badge rounded-pill bg-success-subtle text-success border border-success-subtle d-inline-flex align-items-center gap-1 px-3 py-2 fw-semibold">
                <span>${ch.label}</span>
                <button type="button" class="btn-close" style="font-size: 0.55rem;" aria-label="Bỏ lọc" onclick="${ch.onRemove}"></button>
            </span>
        `).join('') +
        `<button type="button" class="btn btn-link btn-sm text-danger text-decoration-none p-0 ms-1 fw-semibold" onclick="resetFilters()">Xóa tất cả</button>`;
}

function clearFilterField(type, val = '') {
    if (type === 'keyword') {
        document.getElementById('filterKeyword').value = '';
        document.getElementById('headerSearchInput').value = '';
    } else if (type === 'category') {
        document.getElementById('filterCategory').value = 'all';
    } else if (type === 'price') {
        document.getElementById('priceAll').checked = true;
        document.getElementById('filterMinPrice').value = '';
        document.getElementById('filterMaxPrice').value = '';
    } else if (type === 'brand') {
        document.querySelectorAll('.brand-checkbox').forEach(cb => {
            if (cb.value === val) cb.checked = false;
        });
    } else if (type === 'discount') {
        document.getElementById('filterDiscountOnly').checked = false;
    } else if (type === 'stock') {
        document.getElementById('filterInStock').checked = false;
    }
    applyFilters();
}

let currentPage = 1;
const PAGE_SIZE = 12;

function goToPage(pageNum) {
    currentPage = pageNum;
    applyFilters(false);
    const grid = document.getElementById('productsGrid');
    if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderPagination(totalItems) {
    const nav = document.getElementById('paginationNav');
    if (!nav) return;
    const totalPages = Math.ceil(totalItems / PAGE_SIZE);
    if (totalPages <= 1) {
        nav.innerHTML = '';
        return;
    }
    let itemsHtml = `
        <li class="page-item ${currentPage <= 1 ? 'disabled' : ''}">
            <button type="button" class="page-link" onclick="goToPage(${currentPage - 1})">Trước</button>
        </li>`;
    for (let i = 1; i <= totalPages; i++) {
        itemsHtml += `
            <li class="page-item ${i === currentPage ? 'active' : ''}">
                <button type="button" class="page-link" onclick="goToPage(${i})">${i}</button>
            </li>`;
    }
    itemsHtml += `
        <li class="page-item ${currentPage >= totalPages ? 'disabled' : ''}">
            <button type="button" class="page-link" onclick="goToPage(${currentPage + 1})">Sau</button>
        </li>`;
    nav.innerHTML = `<ul class="pagination pagination-sm mb-0">${itemsHtml}</ul>`;
}

function applyFilters(resetPage = true) {
    if (resetPage) currentPage = 1;
    const products = initInventoryCommon();
    const rawKeyword = document.getElementById('filterKeyword').value.trim();
    const keyword = normalizeSearchText(rawKeyword);
    const category = document.getElementById('filterCategory').value;
    const priceRange = document.querySelector('input[name="priceRange"]:checked').value;
    const minPrice = parseInt(document.getElementById('filterMinPrice').value);
    const maxPrice = parseInt(document.getElementById('filterMaxPrice').value);
    const hasCustomPrice = !isNaN(minPrice) || !isNaN(maxPrice);
    const discountOnly = document.getElementById('filterDiscountOnly').checked;
    const inStockOnly = document.getElementById('filterInStock').checked;
    const sortBy = document.getElementById('sortSelect').value;
    const selectedBrands = Array.from(document.querySelectorAll('.brand-checkbox:checked')).map(cb => cb.value);

    const chips = [];
    if (rawKeyword) chips.push({ label: `Từ khóa: ${rawKeyword}`, onRemove: `clearFilterField('keyword')` });
    if (category !== 'all') chips.push({ label: category, onRemove: `clearFilterField('category')` });
    if (hasCustomPrice) {
        const minLbl = !isNaN(minPrice) ? minPrice.toLocaleString('vi-VN') + 'đ' : '0đ';
        const maxLbl = !isNaN(maxPrice) ? maxPrice.toLocaleString('vi-VN') + 'đ' : 'Trở lên';
        chips.push({ label: `Giá: ${minLbl} - ${maxLbl}`, onRemove: `clearFilterField('price')` });
    } else if (priceRange !== 'all') {
        const map = { under300: 'Dưới 300.000đ', '300to600': '300.000đ - 600.000đ', over600: 'Trên 600.000đ' };
        chips.push({ label: `Giá: ${map[priceRange]}`, onRemove: `clearFilterField('price')` });
    }
    selectedBrands.forEach(b => chips.push({ label: `Hãng: ${b}`, onRemove: `clearFilterField('brand', '${b.replace(/'/g, "\\'")}')` }));
    if (discountOnly) chips.push({ label: 'Đang giảm giá', onRemove: `clearFilterField('discount')` });
    if (inStockOnly) chips.push({ label: 'Còn hàng', onRemove: `clearFilterField('stock')` });
    renderActiveFilterChips(chips);

    let filtered = products.filter(item => {
        const nameMatch = normalizeSearchText(`${item.name || ''} ${item.id || ''} ${item.brand || ''} ${item.origin || ''} ${item.category || ''} ${item.uses || ''}`).includes(keyword);
        if (keyword && !nameMatch) return false;
        if (category !== 'all' && item.category !== category) return false;
        const price = parseInt(item.price) || 0;
        if (hasCustomPrice) {
            if (!isNaN(minPrice) && price < minPrice) return false;
            if (!isNaN(maxPrice) && price > maxPrice) return false;
        } else {
            if (priceRange === 'under300' && price >= 300000) return false;
            if (priceRange === '300to600' && (price < 300000 || price > 600000)) return false;
            if (priceRange === 'over600' && price <= 600000) return false;
        }
        if (selectedBrands.length > 0 && !selectedBrands.map(x => x.toLowerCase()).includes((item.brand || 'Chính hãng').trim().toLowerCase())) return false;
        if (discountOnly && (parseInt(item.discountPercent) || 0) <= 0) return false;
        if (inStockOnly && (parseInt(item.stock) || 0) <= 0) return false;
        return true;
    });

    if (sortBy === 'price-asc') filtered.sort((a, b) => (parseInt(a.price) || 0) - (parseInt(b.price) || 0));
    else if (sortBy === 'price-desc') filtered.sort((a, b) => (parseInt(b.price) || 0) - (parseInt(a.price) || 0));
    else if (sortBy === 'sold-desc') filtered.sort((a, b) => (parseInt(b.sold) || 0) - (parseInt(a.sold) || 0));
    else if (sortBy === 'discount-desc') filtered.sort((a, b) => (parseInt(b.discountPercent) || 0) - (parseInt(a.discountPercent) || 0));
    else if (sortBy === 'rating-desc') filtered.sort((a, b) => getProductRatingSummary(b.id).avg - getProductRatingSummary(a.id).avg);
    else if (sortBy === 'newest') filtered.reverse();

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage > totalPages) currentPage = totalPages;
    const startIdx = (currentPage - 1) * PAGE_SIZE;
    const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

    document.getElementById('pageHeading').textContent = category !== 'all' ? category : 'Tất Cả Sản Phẩm';
    document.getElementById('breadcrumbCat').textContent = category !== 'all' ? category : 'Sản phẩm';
    document.getElementById('resultCount').textContent = totalPages > 1
        ? `Tìm thấy ${filtered.length} sản phẩm (Trang ${currentPage}/${totalPages})`
        : `Tìm thấy ${filtered.length} sản phẩm`;

    const grid = document.getElementById('productsGrid');
    grid.innerHTML = '';

    if (filtered.length === 0) {
        renderPagination(0);
        grid.innerHTML = `
            <div class="col-12">
                <div class="bg-white p-5 rounded border text-center">
                    <h5 class="text-muted mb-2">Không tìm thấy sản phẩm phù hợp</h5>
                    <p class="small text-muted mb-3">Vui lòng thử từ khóa khác hoặc bỏ bớt điều kiện lọc.</p>
                    <button class="btn btn-outline-success btn-sm fw-semibold" onclick="resetFilters()">Xem tất cả sản phẩm</button>
                </div>
            </div>
        `;
        return;
    }

    grid.innerHTML = pageItems.map(item => renderProductCardHtml(item, { colClass: 'col-md-4 col-sm-6', onFavCb: '() => applyFilters(false)' })).join('');
    renderPagination(filtered.length);
}

function resetFilters() {
    document.getElementById('filterKeyword').value = '';
    document.getElementById('headerSearchInput').value = '';
    document.getElementById('filterCategory').value = 'all';
    document.getElementById('priceAll').checked = true;
    document.getElementById('filterMinPrice').value = '';
    document.getElementById('filterMaxPrice').value = '';
    document.getElementById('filterDiscountOnly').checked = false;
    document.getElementById('filterInStock').checked = false;
    document.getElementById('sortSelect').value = 'default';
    document.querySelectorAll('.brand-checkbox').forEach(cb => cb.checked = false);
    applyFilters();
}

document.addEventListener('DOMContentLoaded', function() {
    const products = initInventoryCommon();
    renderBrandFilters(products);

    const urlParams = new URLSearchParams(window.location.search);
    const q = urlParams.get('q') || '';
    const cat = urlParams.get('cat') || 'all';

    if (q) {
        document.getElementById('filterKeyword').value = q;
        document.getElementById('headerSearchInput').value = q;
    }
    if (cat && cat !== 'all') {
        const catSelect = document.getElementById('filterCategory');
        if ([...catSelect.options].some(o => o.value === cat)) {
            catSelect.value = cat;
        }
    }

    applyFilters();

    const searchForm = document.getElementById('headerSearchForm');
    if (searchForm) {
        searchForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const suggestionsBox = document.getElementById('searchSuggestions');
            if (suggestionsBox) suggestionsBox.style.display = 'none';
            document.getElementById('filterKeyword').value = document.getElementById('headerSearchInput').value.trim();
            applyFilters();
        });
    }
});
