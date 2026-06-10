document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const globalMsg = document.getElementById('globalMessage');
    globalMsg.className = 'global-message';

    const formData = {
        login: document.getElementById('logLogin').value.trim(),
        password: document.getElementById('logPassword').value
    };

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });

        const result = await response.json();

        if (response.ok) {
            // 🔥 СОХРАНЯЕМ ТОКЕН
            localStorage.setItem('token', result.token);
            localStorage.setItem('user', JSON.stringify(result.user));
            
            globalMsg.textContent = 'Успешный вход!';
            globalMsg.classList.add('success');
            
            setTimeout(() => {
                if (result.user.role === 'admin') {
                    window.location.href = 'admin.html';
                } else {
                    window.location.href = 'index.html';
                }
            }, 1000);
        } else {
            // При логине у нас нет полей (field), поэтому всегда в глобальное сообщение
            globalMsg.textContent = result.message || 'Неверные данные';
            globalMsg.classList.add('error');
        }
    } catch (err) {
        globalMsg.textContent = 'Ошибка сети. Проверьте сервер.';
        globalMsg.classList.add('error');
    }
});