const CONTACT_MIN_CHARS = 20;

function updateContactMessageCounter() {
    const msgEl = document.getElementById('contactMessage');
    const counterEl = document.getElementById('contactMsgCounter');
    if (!msgEl || !counterEl) return;
    const len = msgEl.value.trim().length;
    if (len >= CONTACT_MIN_CHARS) {
        counterEl.textContent = `${len} ký tự`;
        counterEl.className = 'fw-semibold text-success';
    } else if (len > 0) {
        counterEl.textContent = `Còn thiếu ${CONTACT_MIN_CHARS - len} ký tự`;
        counterEl.className = 'fw-semibold text-danger';
    } else {
        counterEl.textContent = `Tối thiểu ${CONTACT_MIN_CHARS} ký tự`;
        counterEl.className = 'fw-semibold text-muted';
    }
}

document.addEventListener('DOMContentLoaded', function () {
    const msgEl = document.getElementById('contactMessage');
    if (msgEl) {
        msgEl.addEventListener('input', updateContactMessageCounter);
        updateContactMessageCounter();
    }
    // Tự động điền thông tin nếu khách đã đăng nhập
    if (localStorage.getItem('isLoggedIn') === 'true') {
        const email = (typeof getCurrentUserEmail === 'function' ? getCurrentUserEmail() : localStorage.getItem('userEmail')) || '';
        const users = JSON.parse(localStorage.getItem('usersList')) || [];
        const user = users.find(u => (u.email || '').toLowerCase() === email.toLowerCase());
        const nameEl = document.getElementById('contactName');
        const phoneEl = document.getElementById('contactPhone');
        const emailEl = document.getElementById('contactEmail');
        if (nameEl && !nameEl.value) nameEl.value = (user && user.username) || localStorage.getItem('username') || '';
        if (phoneEl && !phoneEl.value && user && user.phone) phoneEl.value = user.phone;
        if (emailEl && !emailEl.value && email) emailEl.value = email;
    }
});

function submitContactForm(e) {
    e.preventDefault();
    const errBox = document.getElementById('contactError');
    errBox.classList.add('d-none');

    const name = document.getElementById('contactName').value.trim();
    const phone = document.getElementById('contactPhone').value.trim();
    const email = document.getElementById('contactEmail').value.trim();
    const topic = document.getElementById('contactTopic').value;
    const message = document.getElementById('contactMessage').value.trim();

    if (name.length < 2) {
        errBox.textContent = 'Vui lòng nhập họ và tên hợp lệ!';
        errBox.classList.remove('d-none');
        return;
    }
    if (!isValidVietnamPhone10(phone)) {
        errBox.textContent = 'Vui lòng nhập số điện thoại hợp lệ (10 số, bắt đầu bằng 0).';
        errBox.classList.remove('d-none');
        return;
    }
    if (!isValidEmailStrict(email)) {
        errBox.textContent = 'Vui lòng nhập email hợp lệ.';
        errBox.classList.remove('d-none');
        return;
    }
    if (message.length < CONTACT_MIN_CHARS) {
        errBox.textContent = `Vui lòng nhập nội dung chi tiết tối thiểu ${CONTACT_MIN_CHARS} ký tự, hiện tại mới có ${message.length} ký tự.`;
        errBox.classList.remove('d-none');
        document.getElementById('contactMessage').focus();
        return;
    }

    const requests = JSON.parse(localStorage.getItem('contactRequests')) || [];
    requests.push({ name, phone, email, topic, message, createdAt: new Date().toLocaleString('vi-VN') });
    localStorage.setItem('contactRequests', JSON.stringify(requests));

    showSiteToast('Đã gửi yêu cầu liên hệ thành công! Chúng tôi sẽ phản hồi sớm nhất.');
    e.target.reset();
    updateContactMessageCounter();
}
