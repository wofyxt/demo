document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Сброс ошибок
    document.querySelectorAll('.error-msg').forEach(el => { el.textContent = ''; el.classList.remove('visible'); });
    document.querySelectorAll('input').forEach(el => el.classList.remove('input-error'));
    const globalMsg = document.getElementById('globalMessage');
    globalMsg.className = 'global-message';

    const formData = {
        login: document.getElementById('regLogin').value.trim(),
        password: document.getElementById('regPassword').value,
        fio: document.getElementById('regFio').value.trim(),
        phone: document.getElementById('regPhone').value.trim(),
        email: document.getElementById('regEmail').value.trim()
    };

    // Функция показа ошибки под полем
    const showError = (fieldId, message) => {
        const input = document.getElementById(fieldId);
        // Ищем span с ошибкой. В HTML id="err-login", а поле id="regLogin"
        const errorSpanId = 'err-' + fieldId.replace('reg', '').toLowerCase(); 
        const errorSpan = document.getElementById(errorSpanId);
        if(input) input.classList.add('input-error');
        if(errorSpan) {
            errorSpan.textContent = message;
            errorSpan.classList.add('visible');
        }
    };

    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });

        const result = await response.json();

        if (response.ok) {
            // 🔥 СОХРАНЯЕМ ТОКЕН И ДАННЫЕ ЮЗЕРА
            localStorage.setItem('token', result.token);
            localStorage.setItem('user', JSON.stringify(result.user));
            
            globalMsg.textContent = 'Регистрация успешна! Перенаправление...';
            globalMsg.classList.add('success');
            setTimeout(() => window.location.href = 'index.html', 1500);
        } else {
            // 🔥 УМНАЯ ОБРАБОТКА ОШИБОК
            if (result.field) {
                // Если бэкенд вернул field, значит ошибка конкретного поля
                const inputId = 'reg' + result.field.charAt(0).toUpperCase() + result.field.slice(1);
                showError(inputId, result.message);
            } else {
                // Иначе это глобальная ошибка
                globalMsg.textContent = result.message || 'Произошла ошибка';
                globalMsg.classList.add('error');
            }
        }
    } catch (err) {
        globalMsg.textContent = 'Ошибка сети. Проверьте сервер.';
        globalMsg.classList.add('error');
    }
});