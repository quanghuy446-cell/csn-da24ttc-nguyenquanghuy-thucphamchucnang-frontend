const EYE_OPEN_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_CLOSED_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;

const REG_PROVINCE_API_V2 = 'https://provinces.open-api.vn/api/v2';
let regProvincesCache = [];
const regWardsCache = {};
const regLocState = {
    tab: 'province',
    provinceCode: '',
    provinceName: '',
    wardCode: '',
    wardName: ''
};
let loginCaptchaCode = '';
let adminCaptchaCode = '';
let forgotCaptchaCode = '';
let generatedOtp = '';
let otpExpireAt = 0;
let forgotTargetEmail = '';
let forgotTargetName = '';
let otpTimerInterval = null;

function getEmailOtpConfig() {
    return window.EMAIL_OTP_CONFIG || {};
}

function initEyeButtons() {
    document.querySelectorAll('.btn-eye').forEach((btn) => {
        btn.innerHTML = EYE_OPEN_SVG;
    });
}

function hideMessages() {
    document.getElementById('errMsg').style.display = 'none';
    document.getElementById('sucMsg').style.display = 'none';
}

function showError(msg) {
    hideMessages();
    const err = document.getElementById('errMsg');
    err.textContent = msg;
    err.style.display = 'block';
}

function showSuccess(msg) {
    hideMessages();
    const suc = document.getElementById('sucMsg');
    suc.textContent = msg;
    suc.style.display = 'block';
}

function togglePassVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    if (input.type === 'password') {
        input.type = 'text';
        btn.innerHTML = EYE_CLOSED_SVG;
    } else {
        input.type = 'password';
        btn.innerHTML = EYE_OPEN_SVG;
    }
}

function drawCaptchaOnCanvas(canvasId) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const canvas = document.getElementById(canvasId);
    if (!canvas) return code;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = `rgba(${Math.floor(Math.random()*140)}, ${Math.floor(Math.random()*140)}, ${Math.floor(Math.random()*140)}, 0.45)`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(Math.random() * canvas.width, Math.random() * canvas.height);
        ctx.lineTo(Math.random() * canvas.width, Math.random() * canvas.height);
        ctx.stroke();
    }
    for (let i = 0; i < 32; i++) {
        ctx.fillStyle = `rgba(${Math.floor(Math.random()*160)}, ${Math.floor(Math.random()*160)}, ${Math.floor(Math.random()*160)}, 0.45)`;
        ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 2, 2);
    }

    const colors = ['#0f4c3a', '#0d6efd', '#dc2626', '#7c3aed', '#1e293b'];
    ctx.font = 'bold 23px monospace';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < code.length; i++) {
        ctx.save();
        ctx.translate(16 + i * 22, canvas.height / 2 + (Math.random() * 6 - 3));
        ctx.rotate((Math.random() - 0.5) * 0.36);
        ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
        ctx.fillText(code[i], 0, 0);
        ctx.restore();
    }
    return code;
}

function generateLoginCaptcha() {
    loginCaptchaCode = drawCaptchaOnCanvas('loginCaptchaCanvas');
}

function generateAdminCaptcha() {
    adminCaptchaCode = drawCaptchaOnCanvas('adminCaptchaCanvas');
}

function generateForgotCaptcha() {
    forgotCaptchaCode = drawCaptchaOnCanvas('forgotCaptchaCanvas');
}

function setForgotStepUI(step) {
    [1, 2, 3].forEach((n) => {
        const node = document.getElementById('fStepNode' + n);
        node.classList.remove('active', 'done');
        if (n < step) node.classList.add('done');
        if (n === step) node.classList.add('active');
    });
    document.getElementById('forgotStep1Form').style.display = step === 1 ? 'block' : 'none';
    document.getElementById('forgotStep2Form').style.display = step === 2 ? 'block' : 'none';
    document.getElementById('forgotStep3Form').style.display = step === 3 ? 'block' : 'none';
}

function maskEmail(email) {
    const parts = email.split('@');
    if (parts.length !== 2) return email;
    const local = parts[0];
    const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
    return `${visible}***@${parts[1]}`;
}

function startOtpCountdown() {
    clearInterval(otpTimerInterval);
    let seconds = 60;
    const textEl = document.getElementById('otpCountdownText');
    const resendBtn = document.getElementById('btnResendOtp');
    resendBtn.disabled = true;
    textEl.textContent = `Gửi lại mã sau ${seconds}s`;
    otpTimerInterval = setInterval(() => {
        seconds--;
        if (seconds <= 0) {
            clearInterval(otpTimerInterval);
            textEl.textContent = 'Bạn chưa nhận được mã?';
            resendBtn.disabled = false;
        } else {
            textEl.textContent = `Gửi lại mã sau ${seconds}s`;
        }
    }, 1000);
}

async function issueForgotOtpReal() {
    const cfg = getEmailOtpConfig();
    if (!cfg.publicKey || !cfg.serviceId || !cfg.templateId) {
        showError('Hệ thống gửi mã OTP qua email tạm thời chưa khả dụng. Vui lòng thử lại sau hoặc liên hệ hotline 0914 636 372.');
        return false;
    }
    if (typeof emailjs === 'undefined') {
        showError('Không thể kết nối dịch vụ gửi mã OTP. Vui lòng kiểm tra kết nối mạng và thử lại.');
        return false;
    }

    generatedOtp = String(Math.floor(100000 + Math.random() * 900000));
    otpExpireAt = Date.now() + 15 * 60 * 1000;
    const expireTimeStr = new Date(otpExpireAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

    try {
        await emailjs.send(cfg.serviceId, cfg.templateId, {
            email: forgotTargetEmail,
            to_email: forgotTargetEmail,
            to_name: forgotTargetName || 'Quý khách',
            passcode: generatedOtp,
            otp_code: generatedOtp,
            time: expireTimeStr,
            app_name: 'An Tâm Mart'
        }, {
            publicKey: cfg.publicKey
        });

        document.getElementById('maskedEmailDisplay').textContent = maskEmail(forgotTargetEmail);
        document.getElementById('otpNoticeBox').className = 'alert alert-success py-2 px-3 small mb-3';
        document.getElementById('otpNoticeBox').innerHTML = `Đã gửi mã OTP thật gồm 6 chữ số đến hộp thư <strong>${forgotTargetEmail}</strong> (hiệu lực trong 15 phút). Vui lòng kiểm tra Hộp thư đến hoặc Thư rác (Spam).`;
        document.querySelectorAll('#otpInputsGroup .otp-digit').forEach(inp => inp.value = '');
        const firstOtp = document.querySelector('#otpInputsGroup .otp-digit');
        if (firstOtp) firstOtp.focus();
        startOtpCountdown();
        return true;
    } catch (err) {
        console.error('EmailJS OTP error:', err);
        showError('Không thể gửi mã OTP lúc này. Vui lòng thử lại sau ít phút hoặc liên hệ hotline 0914 636 372.');
        return false;
    }
}

async function resendForgotOtp() {
    hideMessages();
    const btn = document.getElementById('btnResendOtp');
    btn.disabled = true;
    btn.textContent = 'Đang gửi...';
    const ok = await issueForgotOtpReal();
    btn.textContent = 'Gửi lại mã OTP';
    if (ok) {
        showSuccess('Đã gửi lại mã OTP mới vào hộp thư email của bạn.');
    } else {
        btn.disabled = false;
    }
}

function resetForgotFlow() {
    hideMessages();
    clearInterval(otpTimerInterval);
    generatedOtp = '';
    otpExpireAt = 0;
    forgotTargetEmail = '';
    forgotTargetName = '';
    document.getElementById('forgotCaptcha').value = '';
    document.getElementById('forgotNewPass').value = '';
    document.getElementById('forgotConfirmPass').value = '';
    updatePasswordStrength('');
    setForgotStepUI(1);
    generateForgotCaptcha();
}

function syncAuthModeUrl(type) {
    try {
        const url = new URL(window.location.href);
        if (type === 'admin' || type === 'register' || type === 'forgot') {
            url.searchParams.set('mode', type);
        } else {
            url.searchParams.delete('mode');
        }
        window.history.replaceState(null, '', url.toString());
    } catch (_) {}
}

function switchForm(type) {
    hideMessages();
    document.getElementById('loginSection').style.display = 'none';
    document.getElementById('adminLoginSection').style.display = 'none';
    document.getElementById('registerSection').style.display = 'none';
    document.getElementById('forgotSection').style.display = 'none';
    const tabCus = document.getElementById('tabBtnCustomer');
    const tabAdm = document.getElementById('tabBtnAdmin');
    if (tabCus) tabCus.classList.toggle('active', type !== 'admin');
    if (tabAdm) tabAdm.classList.toggle('active', type === 'admin');
    syncAuthModeUrl(type);

    if (type === 'admin') {
        document.getElementById('adminLoginSection').style.display = 'block';
        document.getElementById('adminLoginCaptcha').value = '';
        generateAdminCaptcha();
    } else if (type === 'register') {
        document.getElementById('registerSection').style.display = 'block';
        loadRegProvincesV2();
    } else if (type === 'forgot') {
        document.getElementById('forgotSection').style.display = 'block';
        resetForgotFlow();
    } else {
        document.getElementById('loginSection').style.display = 'block';
        document.getElementById('loginCaptcha').value = '';
        generateLoginCaptcha();
    }
}

function updatePasswordStrength(val) {
    const fill = document.getElementById('strengthFill');
    const label = document.getElementById('strengthLabel');
    if (!val) {
        fill.style.width = '0%';
        fill.style.backgroundColor = '#e2e8f0';
        label.textContent = 'Độ mạnh mật khẩu: Chưa nhập';
        return;
    }
    let score = 0;
    if (val.length >= 6) score++;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score++;
    if (/\d/.test(val) || /[^A-Za-z0-9]/.test(val)) score++;

    if (score <= 1) {
        fill.style.width = '30%';
        fill.style.backgroundColor = '#dc2626';
        label.textContent = 'Độ mạnh mật khẩu: Yếu';
    } else if (score <= 2) {
        fill.style.width = '65%';
        fill.style.backgroundColor = '#f59e0b';
        label.textContent = 'Độ mạnh mật khẩu: Trung bình';
    } else {
        fill.style.width = '100%';
        fill.style.backgroundColor = '#16a34a';
        label.textContent = 'Độ mạnh mật khẩu: Mạnh';
    }
}

async function handleForgotStep1(e) {
    e.preventDefault();
    hideMessages();
    const email = document.getElementById('forgotEmail').value.trim().toLowerCase();
    const captchaInput = document.getElementById('forgotCaptcha').value.trim().toUpperCase();

    if (!isValidEmailStrict(email)) {
        showError('Vui lòng nhập email hợp lệ.');
        return;
    }
    if (captchaInput !== forgotCaptchaCode) {
        showError('Mã xác nhận (CAPTCHA) không đúng, vui lòng thử lại.');
        document.getElementById('forgotCaptcha').value = '';
        generateForgotCaptcha();
        return;
    }
    if (email === 'admin@gmail.com') {
        showError('Tài khoản quản trị mặc định không hỗ trợ đặt lại tại đây.');
        return;
    }

    const users = JSON.parse(localStorage.getItem('usersList')) || [];
    const foundUser = users.find(u => (u.email || '').toLowerCase() === email);
    if (!foundUser) {
        showError('Email này chưa được đăng ký trên hệ thống.');
        document.getElementById('forgotCaptcha').value = '';
        generateForgotCaptcha();
        return;
    }

    forgotTargetEmail = email;
    forgotTargetName = foundUser.username || 'Quý khách';
    const btn = document.getElementById('btnSendOtpStep1');
    btn.disabled = true;
    btn.textContent = 'Đang gửi mã OTP...';
    const sent = await issueForgotOtpReal();
    btn.disabled = false;
    btn.textContent = 'Gửi mã OTP về Email';
    if (sent) {
        setForgotStepUI(2);
    }
}

function handleForgotStep2(e) {
    e.preventDefault();
    hideMessages();
    const otp = Array.from(document.querySelectorAll('#otpInputsGroup .otp-digit')).map(i => i.value.trim()).join('');
    if (otp.length !== 6) {
        showError('Vui lòng nhập đầy đủ 6 chữ số OTP.');
        return;
    }
    if (Date.now() > otpExpireAt) {
        showError('Mã OTP đã hết hạn (quá 15 phút). Vui lòng bấm Gửi lại mã OTP.');
        return;
    }
    if (otp !== generatedOtp) {
        showError('Mã OTP không chính xác, vui lòng kiểm tra lại hộp thư email.');
        return;
    }
    clearInterval(otpTimerInterval);
    setForgotStepUI(3);
    showSuccess('Xác thực OTP thành công. Mời bạn nhập mật khẩu mới.');
}

function handleForgotStep3(e) {
    e.preventDefault();
    hideMessages();
    const newPass = document.getElementById('forgotNewPass').value;
    const confirmPass = document.getElementById('forgotConfirmPass').value;

    if (newPass.trim().length < 6 || /\s/.test(newPass)) {
        showError('Mật khẩu mới phải có tối thiểu 6 ký tự và không chứa khoảng trắng.');
        return;
    }
    if (newPass !== confirmPass) {
        showError('Mật khẩu xác nhận không khớp.');
        return;
    }

    const users = JSON.parse(localStorage.getItem('usersList')) || [];
    const idx = users.findIndex(u => (u.email || '').toLowerCase() === forgotTargetEmail);
    if (idx === -1) {
        showError('Không tìm thấy tài khoản để cập nhật.');
        return;
    }
    users[idx].password = newPass;
    localStorage.setItem('usersList', JSON.stringify(users));

    document.getElementById('loginEmail').value = users[idx].email;
    switchForm('login');
    showSuccess('Đặt lại mật khẩu thành công. Bạn có thể đăng nhập ngay.');
}

function normalizeRegLocText(str) {
    return (str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
}

function updateRegLocTriggerText() {
    const trigger = document.getElementById('regLocTrigger');
    const textEl = document.getElementById('regLocText');
    if (!trigger || !textEl) return;
    if (regLocState.provinceName && regLocState.wardName) {
        textEl.textContent = `${regLocState.wardName}, ${regLocState.provinceName}`;
        trigger.classList.remove('is-placeholder');
    } else if (regLocState.provinceName) {
        textEl.textContent = `${regLocState.provinceName} — chọn Phường/Xã`;
        trigger.classList.remove('is-placeholder');
    } else {
        textEl.textContent = 'Tỉnh/TP, Phường/Xã';
        trigger.classList.add('is-placeholder');
    }
}

function closeRegLocPanel() {
    const panel = document.getElementById('regLocPanel');
    const trigger = document.getElementById('regLocTrigger');
    if (panel) panel.classList.remove('open');
    if (trigger) trigger.classList.remove('open');
}

async function toggleRegLocPanel() {
    const panel = document.getElementById('regLocPanel');
    const trigger = document.getElementById('regLocTrigger');
    if (!panel || !trigger) return;
    const willOpen = !panel.classList.contains('open');
    if (!willOpen) {
        closeRegLocPanel();
        return;
    }
    panel.classList.add('open');
    trigger.classList.add('open');
    const searchEl = document.getElementById('regLocSearch');
    if (searchEl) searchEl.value = '';
    if (regProvincesCache.length === 0) {
        await loadRegProvincesV2();
    }
    renderRegLocList('');
    if (searchEl) setTimeout(() => searchEl.focus(), 40);
}

function switchRegLocTab(tab) {
    if (tab === 'ward' && !regLocState.provinceCode) return;
    regLocState.tab = tab;
    const tabProv = document.getElementById('regTabProvince');
    const tabWard = document.getElementById('regTabWard');
    if (tabProv) tabProv.classList.toggle('active', tab === 'province');
    if (tabWard) tabWard.classList.toggle('active', tab === 'ward');
    const searchEl = document.getElementById('regLocSearch');
    if (searchEl) searchEl.value = '';
    renderRegLocList('');
}

function renderRegLocList(keyword) {
    const listEl = document.getElementById('regLocList');
    if (!listEl) return;
    const kw = normalizeRegLocText((keyword || '').trim());
    const items = regLocState.tab === 'province'
        ? regProvincesCache
        : (regWardsCache[regLocState.provinceCode] || []);

    if (items.length === 0) {
        listEl.innerHTML = '<div class="text-muted small text-center py-3">Đang tải danh sách...</div>';
        return;
    }

    const filtered = kw
        ? items.filter(item => normalizeRegLocText(item.name).includes(kw))
        : items;

    if (filtered.length === 0) {
        listEl.innerHTML = '<div class="text-muted small text-center py-3">Không tìm thấy kết quả phù hợp.</div>';
        return;
    }

    const selectedCode = regLocState.tab === 'province' ? regLocState.provinceCode : regLocState.wardCode;
    listEl.innerHTML = filtered.map(item => {
        const codeStr = String(item.code);
        const isSel = codeStr === String(selectedCode);
        const fn = regLocState.tab === 'province' ? 'selectRegProvince' : 'selectRegWard';
        const safeName = String(item.name).replace(/'/g, "\\'");
        return `<button type="button" class="ck-loc-item${isSel ? ' selected' : ''}" onclick="${fn}('${codeStr}', '${safeName}')">${item.name}</button>`;
    }).join('');
}

async function selectRegProvince(code, name) {
    regLocState.provinceCode = String(code);
    regLocState.provinceName = name;
    regLocState.wardCode = '';
    regLocState.wardName = '';
    const tabWard = document.getElementById('regTabWard');
    if (tabWard) tabWard.disabled = false;
    updateRegLocTriggerText();
    switchRegLocTab('ward');
    await loadRegWardsByProvince(code);
    renderRegLocList('');
}

function selectRegWard(code, name) {
    regLocState.wardCode = String(code);
    regLocState.wardName = name;
    updateRegLocTriggerText();
    closeRegLocPanel();
}

function resetRegLocationPicker() {
    regLocState.tab = 'province';
    regLocState.provinceCode = '';
    regLocState.provinceName = '';
    regLocState.wardCode = '';
    regLocState.wardName = '';
    const tabProv = document.getElementById('regTabProvince');
    const tabWard = document.getElementById('regTabWard');
    if (tabProv) tabProv.classList.add('active');
    if (tabWard) {
        tabWard.classList.remove('active');
        tabWard.disabled = true;
    }
    const searchEl = document.getElementById('regLocSearch');
    if (searchEl) searchEl.value = '';
    updateRegLocTriggerText();
    closeRegLocPanel();
}

async function loadRegProvincesV2() {
    const errEl = document.getElementById('regApiError');
    if (regProvincesCache.length > 0) return;
    try {
        if (errEl) errEl.style.display = 'none';
        const res = await fetch(`${REG_PROVINCE_API_V2}/p/`);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const provinces = await res.json();
        regProvincesCache = Array.isArray(provinces) ? provinces : [];
    } catch (err) {
        if (errEl) {
            errEl.textContent = 'Không thể tải danh sách Tỉnh/Thành phố, vui lòng kiểm tra kết nối mạng.';
            errEl.style.display = 'block';
        }
    }
}

async function loadRegWardsByProvince(provinceCode) {
    const errEl = document.getElementById('regApiError');
    if (errEl) errEl.style.display = 'none';
    if (!provinceCode) return;
    if (Array.isArray(regWardsCache[provinceCode]) && regWardsCache[provinceCode].length > 0) return;
    try {
        let wards = [];
        const res = await fetch(`${REG_PROVINCE_API_V2}/p/${provinceCode}?depth=2`);
        if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.wards)) wards = data.wards;
        }
        if (wards.length === 0) {
            const resW = await fetch(`${REG_PROVINCE_API_V2}/w/?province=${provinceCode}`);
            if (resW.ok) wards = await resW.json();
        }
        regWardsCache[provinceCode] = Array.isArray(wards) ? wards : [];
    } catch (err) {
        if (errEl) {
            errEl.textContent = 'Không thể tải danh sách Phường/Xã, vui lòng thử lại.';
            errEl.style.display = 'block';
        }
    }
}

function handleRegister(e) {
    e.preventDefault();
    hideMessages();
    const name = document.getElementById('regName').value.trim();
    const phone = (document.getElementById('regPhone')?.value || '').replace(/\s+/g, '');
    const email = document.getElementById('regEmail').value.trim().toLowerCase();
    const street = (document.getElementById('regStreetAddress')?.value || '').trim();
    const pass = document.getElementById('regPass').value;
    const confirmPass = document.getElementById('regConfirmPass').value;

    if (name.length < 2) {
        showError('Vui lòng nhập họ và tên hợp lệ.');
        return;
    }
    if (!isValidVietnamPhone10(phone)) {
        showError('Vui lòng nhập số điện thoại hợp lệ (10 số, bắt đầu bằng 0).');
        return;
    }
    if (!isValidEmailStrict(email)) {
        showError('Vui lòng nhập email hợp lệ.');
        return;
    }
    if (street.length < 5 || !regLocState.provinceCode || !regLocState.wardCode) {
        showError('Vui lòng nhập địa chỉ cụ thể (tối thiểu 5 ký tự) và chọn đầy đủ Tỉnh/Thành phố, Phường/Xã.');
        return;
    }
    if (pass.trim().length < 6 || /\s/.test(pass)) {
        showError('Mật khẩu phải có tối thiểu 6 ký tự và không chứa khoảng trắng.');
        return;
    }
    if (pass !== confirmPass) {
        showError('Mật khẩu xác nhận không khớp.');
        return;
    }

    const users = JSON.parse(localStorage.getItem('usersList')) || [];
    const exist = users.some(u => (u.email || '').toLowerCase() === email);
    if (exist || email === 'admin@gmail.com') {
        showError('Email này đã được đăng ký, vui lòng dùng email khác.');
        return;
    }

    const provinceName = regLocState.provinceName;
    const wardName = regLocState.wardName;
    users.push({
        username: name,
        email: email,
        phone: phone,
        provinceCode: regLocState.provinceCode,
        provinceName: provinceName,
        wardCode: regLocState.wardCode,
        wardName: wardName,
        street: street,
        address: `${street}, ${wardName}, ${provinceName}`,
        password: pass,
        role: 'customer',
        provider: 'local'
    });
    localStorage.setItem('usersList', JSON.stringify(users));

    document.getElementById('regName').value = '';
    if (document.getElementById('regPhone')) document.getElementById('regPhone').value = '';
    document.getElementById('regEmail').value = '';
    if (document.getElementById('regStreetAddress')) document.getElementById('regStreetAddress').value = '';
    resetRegLocationPicker();
    document.getElementById('regPass').value = '';
    document.getElementById('regConfirmPass').value = '';
    document.getElementById('loginEmail').value = email;
    switchForm('login');
    showSuccess('Đăng ký tài khoản thành công! Thông tin giao hàng của bạn đã được lưu sẵn vào tài khoản.');
}

function handleLogin(e) {
    e.preventDefault();
    hideMessages();
    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const pass = document.getElementById('loginPass').value;
    const captchaInput = document.getElementById('loginCaptcha').value.trim().toUpperCase();

    if (!isValidEmailStrict(email)) {
        showError('Vui lòng nhập email hợp lệ.');
        return;
    }
    if (captchaInput !== loginCaptchaCode) {
        showError('Mã xác nhận (CAPTCHA) không đúng, vui lòng thử lại.');
        document.getElementById('loginCaptcha').value = '';
        generateLoginCaptcha();
        return;
    }

    if (email === 'admin@gmail.com') {
        showError('Tài khoản Quản trị viên vui lòng đăng nhập tại mục Quản Trị Viên ở phía trên.');
        document.getElementById('loginCaptcha').value = '';
        generateLoginCaptcha();
        return;
    }

    const users = JSON.parse(localStorage.getItem('usersList')) || [];
    const validUser = users.find(u => (u.email || '').toLowerCase() === email && u.password === pass);

    if (validUser) {
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('userRole', 'customer');
        localStorage.setItem('username', validUser.username);
        localStorage.setItem('userEmail', validUser.email.toLowerCase());
        const redirectRaw = new URLSearchParams(window.location.search).get('redirect') || '';
        let targetUrl = '../../index.html';
        if (redirectRaw) {
            try {
                const parsed = new URL(redirectRaw, window.location.href);
                if (parsed.origin === window.location.origin && !/dangnhap\.html|quantri\.html/i.test(parsed.pathname)) {
                    targetUrl = parsed.href;
                }
            } catch (_) {}
        }
        window.location.href = targetUrl;
    } else {
        showError('Email hoặc mật khẩu không chính xác.');
        document.getElementById('loginCaptcha').value = '';
        generateLoginCaptcha();
    }
}

function handleAdminLogin(e) {
    e.preventDefault();
    hideMessages();
    const email = document.getElementById('adminLoginEmail').value.trim().toLowerCase();
    const pass = document.getElementById('adminLoginPass').value;
    const captchaInput = document.getElementById('adminLoginCaptcha').value.trim().toUpperCase();

    if (!isValidEmailStrict(email)) {
        showError('Vui lòng nhập email quản trị hợp lệ.');
        return;
    }
    if (captchaInput !== adminCaptchaCode) {
        showError('Mã xác nhận (CAPTCHA) không đúng, vui lòng thử lại.');
        document.getElementById('adminLoginCaptcha').value = '';
        generateAdminCaptcha();
        return;
    }
    if (email === 'admin@gmail.com' && pass === '123456') {
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('userRole', 'admin');
        localStorage.setItem('username', 'Quản Trị Viên');
        localStorage.setItem('userEmail', 'admin@gmail.com');
        window.location.href = 'quantri.html';
    } else {
        showError('Thông tin tài khoản Quản trị viên không chính xác.');
        document.getElementById('adminLoginCaptcha').value = '';
        generateAdminCaptcha();
    }
}


document.addEventListener('DOMContentLoaded', function() {
    initEyeButtons();
    document.addEventListener('click', function (e) {
        const wrap = document.getElementById('regLocWrap');
        if (wrap && !wrap.contains(e.target)) {
            closeRegLocPanel();
        }
    });
    const mode = new URLSearchParams(window.location.search).get('mode');
    if (mode === 'admin') {
        switchForm('admin');
    } else if (mode === 'register') {
        switchForm('register');
    } else if (mode === 'forgot') {
        switchForm('forgot');
    } else {
        generateLoginCaptcha();
    }
    const otpDigits = Array.from(document.querySelectorAll('#otpInputsGroup .otp-digit'));
    otpDigits.forEach((input, idx) => {
        input.addEventListener('focus', () => {
            setTimeout(() => input.select(), 0);
        });
        input.addEventListener('input', (e) => {
            const digits = (e.target.value || '').replace(/\D/g, '');
            if (!digits) {
                e.target.value = '';
                return;
            }
            if (digits.length === 1) {
                e.target.value = digits;
                if (idx < otpDigits.length - 1) otpDigits[idx + 1].focus();
            } else {
                const chars = digits.slice(0, otpDigits.length - idx).split('');
                chars.forEach((ch, offset) => {
                    otpDigits[idx + offset].value = ch;
                });
                const nextIdx = Math.min(idx + chars.length, otpDigits.length - 1);
                otpDigits[nextIdx].focus();
            }
        });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace') {
                if (input.value) {
                    input.value = '';
                    e.preventDefault();
                } else if (idx > 0) {
                    otpDigits[idx - 1].value = '';
                    otpDigits[idx - 1].focus();
                    e.preventDefault();
                }
            } else if (e.key === 'ArrowLeft' && idx > 0) {
                e.preventDefault();
                otpDigits[idx - 1].focus();
            } else if (e.key === 'ArrowRight' && idx < otpDigits.length - 1) {
                e.preventDefault();
                otpDigits[idx + 1].focus();
            }
        });
        input.addEventListener('paste', (e) => {
            e.preventDefault();
            const pasted = (e.clipboardData || window.clipboardData).getData('text').replace(/\D/g, '').slice(0, 6);
            if (!pasted) return;
            pasted.split('').forEach((ch, i) => {
                if (otpDigits[i]) otpDigits[i].value = ch;
            });
            const targetIdx = Math.min(pasted.length, otpDigits.length - 1);
            otpDigits[targetIdx].focus();
        });
    });
});
