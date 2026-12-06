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
        errBox.textContent = 'Vui lòng nhập đủ 10 số.';
        errBox.classList.remove('d-none');
        return;
    }
    if (!isValidEmailStrict(email)) {
        errBox.textContent = 'Vui lòng nhập email hợp lệ.';
        errBox.classList.remove('d-none');
        return;
    }
    if (message.length < 10) {
        errBox.textContent = 'Vui lòng nhập nội dung chi tiết (tối thiểu 10 ký tự)!';
        errBox.classList.remove('d-none');
        return;
    }

    const requests = JSON.parse(localStorage.getItem('contactRequests')) || [];
    requests.push({ name, phone, email, topic, message, createdAt: new Date().toLocaleString('vi-VN') });
    localStorage.setItem('contactRequests', JSON.stringify(requests));

    showSiteToast('Đã gửi yêu cầu liên hệ thành công! Chúng tôi sẽ phản hồi sớm nhất.');
    e.target.reset();
}
