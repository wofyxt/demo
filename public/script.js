// ============================================
// 1. ЛОГИКА СЛАЙДЕРА
// ============================================
let currentSlide = 0;
const slides = document.querySelectorAll('.slide');
const totalSlides = slides.length;
const dots = document.querySelectorAll('.dot');

function showSlide(index) {
    slides.forEach(slide => slide.classList.remove('active'));
    if (slides[index]) slides[index].classList.add('active');
}

function updateDots() {
    dots.forEach((dot, index) => {
        dot.classList.toggle('active', index === currentSlide);
    });
}

function nextSlide() {
    currentSlide = (currentSlide + 1) % totalSlides;
    showSlide(currentSlide);
    updateDots();
}

function prevSlide() {
    currentSlide = (currentSlide - 1 + totalSlides) % totalSlides;
    showSlide(currentSlide);
    updateDots();
}

// Запускаем слайдер только если он есть на странице
if (totalSlides > 0) {
    let slideInterval = setInterval(nextSlide, 3000);
    
    const prevBtn = document.querySelector('.slider-btn.prev');
    const nextBtn = document.querySelector('.slider-btn.next');
    
    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            clearInterval(slideInterval);
            prevSlide();
            slideInterval = setInterval(nextSlide, 3000);
        });
    }
    
    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            clearInterval(slideInterval);
            nextSlide();
            slideInterval = setInterval(nextSlide, 3000);
        });
    }
    
    dots.forEach(dot => {
        dot.addEventListener('click', () => {
            currentSlide = parseInt(dot.dataset.index);
            showSlide(currentSlide);
            updateDots();
            clearInterval(slideInterval);
            slideInterval = setInterval(nextSlide, 3000);
        });
    });
    
    updateDots();
}

// ============================================
// 2. ОБНОВЛЕНИЕ ШАПКИ ПОСЛЕ АВТОРИЗАЦИИ
// ============================================
function updateHeader() {
    const user = JSON.parse(localStorage.getItem('user'));
    const token = localStorage.getItem('token');
    const nav = document.querySelector('header nav');
    
    if (nav && user && token) {
        // Пользователь авторизован - меняем ссылки
        nav.innerHTML = `
            <a href="index.html" class="nav-link active">Главная</a>
            <a href="profile.html" class="nav-link">Мои заявки</a>
            ${user.role === 'admin' ? '<a href="admin.html" class="nav-link">Админка</a>' : ''}
            <a href="#" class="nav-link" id="logoutBtn">Выход (${user.fio || user.login})</a>
        `;
        
        // Обработчик выхода
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = 'login.html';
            });
        }
    }
}

// Запускаем обновление шапки
updateHeader();

// ============================================
// 3. ОТПРАВКА ФОРМЫ ЗАЯВКИ (С ПРОВЕРКОЙ ТОКЕНА)
// ============================================
const form = document.getElementById('applicationForm');
const messageEl = document.getElementById('formMessage');

if (form) {
    console.log('✅ Форма заявки найдена');
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault(); // ❗ ВАЖНО: отменяем стандартную отправку формы
        
        console.log('🚀 Кнопка "Отправить" нажата!');
        
        // 🔥 ПРОВЕРКА АВТОРИЗАЦИИ
        const token = localStorage.getItem('token');
        const user = JSON.parse(localStorage.getItem('user') || 'null');
        
        console.log('🔑 Токен:', token ? 'есть' : 'НЕТ');
        console.log('👤 Пользователь:', user);
        
        if (!token || !user) {
            console.warn('⚠️ Пользователь не авторизован!');
            if (messageEl) {
                messageEl.style.color = 'red';
                messageEl.textContent = '⚠️ Пожалуйста, войдите в систему для отправки заявки!';
            }
            // Перенаправляем на страницу входа через 2 секунды
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 2000);
            return; // ❗ Останавливаем выполнение
        }
        
        // 🔥 ВАЛИДАЦИЯ ДАТЫ
        const startDate = document.getElementById('startDate').value.trim();
        const dateRegex = /^\d{2}\.\d{2}\.\d{4}$/;
        
        if (!dateRegex.test(startDate)) {
            console.warn('⚠️ Неверный формат даты:', startDate);
            if (messageEl) {
                messageEl.style.color = 'red';
                messageEl.textContent = '❌ Дата должна быть в формате ДД.ММ.ГГГГ';
            }
            return;
        }
        
        // 🔥 ФОРМИРУЕМ ДАННЫЕ (user_id больше не нужен!)
        const formData = {
            course_id: document.getElementById('course').value,
            start_date: startDate,
            payment_method: document.getElementById('payment').value
        };
        
        console.log('📤 Отправляем данные:', formData);
        
        // 🔥 ОТПРАВКА НА СЕРВЕР С JWT ТОКЕНОМ
        try {
            const response = await fetch('/api/applications', {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + token // 🔥 КЛЮЧЕВОЙ МОМЕНТ!
                },
                body: JSON.stringify(formData)
            });
            
            console.log('📥 Ответ сервера, статус:', response.status);
            
            const result = await response.json();
            console.log('📥 Тело ответа:', result);
            
            if (response.ok) {
                if (messageEl) {
                    messageEl.style.color = 'green';
                    messageEl.textContent = '✅ Заявка успешно отправлена!';
                }
                form.reset();
                
                // Очищаем сообщение через 3 секунды
                setTimeout(() => {
                    if (messageEl) messageEl.textContent = '';
                }, 3000);
            } else {
                // 🔥 ОБРАБОТКА ОШИБОК
                const errorMsg = result.message || 'Произошла ошибка при отправке';
                console.error('❌ Ошибка:', errorMsg);
                
                if (messageEl) {
                    messageEl.style.color = 'red';
                    messageEl.textContent = '❌ ' + errorMsg;
                }
                
                // Если токен истек - перенаправляем на логин
                if (response.status === 401 || response.status === 403) {
                    setTimeout(() => {
                        localStorage.removeItem('token');
                        localStorage.removeItem('user');
                        window.location.href = 'login.html';
                    }, 2000);
                }
            }
        } catch (err) {
            console.error('💥 Ошибка сети:', err);
            if (messageEl) {
                messageEl.style.color = 'red';
                messageEl.textContent = '💥 Ошибка сети. Проверьте, запущен ли сервер.';
            }
        }
    });
} else {
    console.log('ℹ️ Форма заявки не найдена на этой странице (это нормально для других страниц)');
}