// ============================================
// ПРОВЕРКА АВТОРИЗАЦИИ
// ============================================
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user) {
    window.location.href = 'login.html';
} else {
    document.getElementById('userGreeting').textContent = 
        `Добро пожаловать, ${user.fio || user.login}!`;
    
    // Обработчик выхода
    document.getElementById('logoutBtn').addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = 'login.html';
    });
}

// ============================================
// ЗАГРУЗКА ЗАЯВОК
// ============================================
async function loadApplications() {
    const list = document.getElementById('applicationsList');
    
    try {
        const response = await fetch('/api/my-applications', {
            headers: { 'Authorization': 'Bearer ' + token }
        });
        
        if (response.status === 401 || response.status === 403) {
            localStorage.clear();
            window.location.href = 'login.html';
            return;
        }
        
        const applications = await response.json();
        
        if (applications.length === 0) {
            list.innerHTML = '<p class="empty-text">У вас пока нет заявок. <a href="index.html">Оставить заявку</a></p>';
            return;
        }
        
        list.innerHTML = applications.map(app => {
            const statusClass = app.status.toLowerCase().replace(/\s/g, '-');
            const canReview = app.status === 'Обучение завершено';
            
            return `
                <div class="application-card glass">
                    <div class="app-header">
                        <h4>${app.course_name}</h4>
                        <span class="status-badge status-${statusClass}">${app.status}</span>
                    </div>
                    <div class="app-body">
                        <p><strong>📅 Дата начала:</strong> ${formatDate(app.start_date)}</p>
                        <p><strong>💳 Оплата:</strong> ${app.payment_method === 'cash' ? 'Наличными' : 'Переводом по телефону'}</p>
                        <p><strong>🕐 Подана:</strong> ${formatDateTime(app.created_at)}</p>
                    </div>
                    <div class="app-footer">
                        ${canReview ? `
                            <button class="btn-review" onclick="openReviewModal(${app.id})">
                                ✍️ Оставить отзыв
                            </button>
                        ` : `
                            <span class="review-hint">Отзыв доступен после завершения обучения</span>
                        `}
                    </div>
                </div>
            `;
        }).join('');
        
    } catch (err) {
        console.error(err);
        list.innerHTML = '<p class="empty-text error-text">Ошибка загрузки заявок. Проверьте подключение к серверу.</p>';
    }
}

// ============================================
// ЗАГРУЗКА ОТЗЫВОВ
// ============================================
async function loadReviews() {
    const list = document.getElementById('reviewsList');
    
    try {
        const response = await fetch('/api/my-reviews', {
            headers: { 'Authorization': 'Bearer ' + token }
        });
        
        const reviews = await response.json();
        
        if (reviews.length === 0) {
            list.innerHTML = '<p class="empty-text">У вас пока нет отзывов</p>';
            return;
        }
        
        list.innerHTML = reviews.map(review => `
            <div class="review-card glass">
                <div class="review-header">
                    <h4>${review.course_name}</h4>
                    <div class="review-rating">
                        ${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}
                    </div>
                </div>
                <p class="review-text">${review.comment}</p>
                <p class="review-date">${formatDateTime(review.created_at)}</p>
            </div>
        `).join('');
        
    } catch (err) {
        console.error(err);
    }
}

// ============================================
// МОДАЛЬНОЕ ОКНО ОТЗЫВА
// ============================================
const modal = document.getElementById('reviewModal');
const closeModal = document.querySelector('.close-modal');
let selectedRating = 0;

function openReviewModal(appId) {
    document.getElementById('reviewAppId').value = appId;
    document.getElementById('reviewForm').reset();
    document.getElementById('ratingValue').value = 0;
    selectedRating = 0;
    updateStars(0);
    modal.style.display = 'flex';
}

closeModal.onclick = () => modal.style.display = 'none';
window.onclick = (e) => {
    if (e.target === modal) modal.style.display = 'none';
};

// Обработчик звёздочек
document.querySelectorAll('.star').forEach(star => {
    star.addEventListener('click', () => {
        selectedRating = parseInt(star.dataset.value);
        document.getElementById('ratingValue').value = selectedRating;
        updateStars(selectedRating);
    });
    
    star.addEventListener('mouseenter', () => updateStars(parseInt(star.dataset.value)));
});

document.getElementById('ratingStars').addEventListener('mouseleave', () => updateStars(selectedRating));

function updateStars(rating) {
    document.querySelectorAll('.star').forEach((star, index) => {
        star.classList.toggle('active', index < rating);
    });
}

// Отправка отзыва
document.getElementById('reviewForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const messageEl = document.getElementById('reviewMessage');
    const appId = document.getElementById('reviewAppId').value;
    const rating = parseInt(document.getElementById('ratingValue').value);
    const comment = document.getElementById('reviewComment').value.trim();
    
    if (rating === 0) {
        messageEl.textContent = 'Пожалуйста, поставьте оценку';
        messageEl.style.color = 'red';
        return;
    }
    
    try {
        const response = await fetch('/api/reviews', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + token
            },
            body: JSON.stringify({ 
                application_id: appId, 
                rating, 
                comment 
            })
        });
        
        const result = await response.json();
        
        if (response.ok) {
            messageEl.textContent = '✅ Отзыв отправлен!';
            messageEl.style.color = 'green';
            setTimeout(() => {
                modal.style.display = 'none';
                loadApplications();
                loadReviews();
            }, 1500);
        } else {
            messageEl.textContent = result.message;
            messageEl.style.color = 'red';
        }
    } catch (err) {
        messageEl.textContent = 'Ошибка сети';
        messageEl.style.color = 'red';
    }
});

// ============================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ============================================
function formatDate(dateStr) {
    if (!dateStr) return '—';
    const date = new Date(dateStr);
    return date.toLocaleDateString('ru-RU');
}

function formatDateTime(dateStr) {
    if (!dateStr) return '—';
    const date = new Date(dateStr);
    return date.toLocaleString('ru-RU', { 
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
}

// Запускаем загрузку
loadApplications();
loadReviews();