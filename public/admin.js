// 1. ПРОВЕРКА ПРАВ ДОСТУПА
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user || user.role !== 'admin') {
    alert('Доступ запрещен. Требуются права администратора.');
    window.location.href = 'login.html';
} else {
    document.getElementById('logoutBtn').addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.clear();
        window.location.href = 'login.html';
    });
}

// 2. ПЕРЕМЕННЫЕ СОСТОЯНИЯ
let currentPage = 1;
const limit = 10;
let currentFilter = '';

// 3. ЗАГРУЗКА ЗАЯВОК
async function loadApplications() {
    const tbody = document.getElementById('applicationsTableBody');
    tbody.innerHTML = '<tr><td colspan="7" class="loading-text">Загрузка данных...</td></tr>';

    try {
        // Формируем URL с параметрами фильтрации и пагинации
        let url = `/api/admin/applications?page=${currentPage}&limit=${limit}`;
        if (currentFilter) {
            url += `&status=${encodeURIComponent(currentFilter)}`;
        }

        const response = await fetch(url, {
            headers: { 'Authorization': 'Bearer ' + token }
        });

        if (response.status === 401 || response.status === 403) {
            localStorage.clear();
            window.location.href = 'login.html';
            return;
        }

        const applications = await response.json();
        renderTable(applications);
        updatePagination(applications.length);

    } catch (err) {
        console.error(err);
        tbody.innerHTML = '<tr><td colspan="7" class="error-text">Ошибка загрузки данных</td></tr>';
    }
}


// 4. ОТРИСОВКА ТАБЛИЦЫ
function renderTable(applications) {
    const tbody = document.getElementById('applicationsTableBody');
    
    if (applications.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-text">Заявки не найдены</td></tr>';
        return;
    }

    tbody.innerHTML = applications.map(app => {
        const statusClass = app.status.toLowerCase().replace(/\s/g, '-');
        
        return `
            <tr>
                <td>#${app.id}</td>
                <td>${app.fio}</td>
                <td>${app.course_name}</td>
                <td>${formatDate(app.start_date)}</td>
                <td>${app.payment_method === 'cash' ? 'Наличные' : 'Перевод'}</td>
                <td><span class="status-badge status-${statusClass}">${app.status}</span></td>
                <td>
                    <select class="status-select" onchange="changeStatus(${app.id}, this.value)">
                        <option value="Новая" ${app.status === 'Новая' ? 'selected' : ''}>Новая</option>
                        <option value="Идет обучение" ${app.status === 'Идет обучение' ? 'selected' : ''}>Идет обучение</option>
                        <option value="Обучение завершено" ${app.status === 'Обучение завершено' ? 'selected' : ''}>Обучение завершено</option>
                    </select>
                </td>
            </tr>
        `;
    }).join('');
}

// 5. СМЕНА СТАТУСА + TOAST УВЕДОМЛЕНИЕ
async function changeStatus(appId, newStatus) {
    try {
        const response = await fetch(`/api/admin/applications/${appId}`, {
            method: 'PUT',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + token 
            },
            body: JSON.stringify({ status: newStatus })
        });

        const result = await response.json();

        if (response.ok) {
            showToast('Статус заявки успешно обновлен!', 'success');
            loadApplications(); 
        } else {
            showToast('' + result.message, 'error');
        }
    } catch (err) {
        showToast(' Ошибка сети', 'error');
    }
}

// 6. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
function showToast(message, type) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast show ${type}`;
    
    setTimeout(() => {
        toast.className = toast.className.replace('show', '');
    }, 3000);
}

function updatePagination(currentPageSize) {
    document.getElementById('pageInfo').textContent = `Страница ${currentPage}`;
    document.getElementById('prevPage').disabled = currentPage === 1;
    document.getElementById('nextPage').disabled = currentPageSize < limit; 
}

function formatDate(dateStr) {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('ru-RU');
}

// 7. ОБРАБОТЧИКИ СОБЫТИЙ
document.getElementById('statusFilter').addEventListener('change', (e) => {
    currentFilter = e.target.value;
    currentPage = 1; // Сброс на первую страницу при смене фильтра
    loadApplications();
});

document.getElementById('prevPage').addEventListener('click', () => {
    if (currentPage > 1) {
        currentPage--;
        loadApplications();
    }
});

document.getElementById('nextPage').addEventListener('click', () => {
    currentPage++;
    loadApplications();
});

// Запуск при загрузке
loadApplications();