const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken'); // 🔥 Подключаем JWT
const pool = require('./db');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// Проверка БД
pool.connect((err) => {
    if (err) console.error('❌ Ошибка БД:', err.stack);
    else console.log('✅ БД подключена!');
});

// 🔥 УНИВЕРСАЛЬНАЯ ФУНКЦИЯ ДЛЯ ВАЛИДАЦИИ (чтобы не дублировать код)
const validateUserInput = ({ login, password, fio, phone, email }) => {
    if (!/^[a-zA-Z0-9]{6,}$/.test(login)) return { message: 'Логин: только латиница и цифры, мин. 6 символов', field: 'login' };
    if (password.length < 8) return { message: 'Пароль: минимум 8 символов', field: 'password' };
    if (!/^[а-яА-ЯёЁ\s]+$/.test(fio)) return { message: 'ФИО: только кириллица и пробелы', field: 'fio' };
    if (!/^8\(\d{3}\)\d{3}-\d{2}-\d{2}$/.test(phone)) return { message: 'Телефон: формат 8(XXX)XXX-XX-XX', field: 'phone' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { message: 'Некорректный формат email', field: 'email' };
    return null; // Ошибок нет
};

// 1. РЕГИСТРАЦИЯ
app.post('/api/register', async (req, res) => {
    const { login, password, fio, phone, email } = req.body;

    // 1.1 Валидация
    const validationError = validateUserInput(req.body);
    if (validationError) return res.status(400).json(validationError); // 🔥 Теперь фронтенд получит и message, и field

    try {
        const checkUser = await pool.query('SELECT id FROM users WHERE login = $1', [login]);
        if (checkUser.rows.length > 0) {
            return res.status(400).json({ message: 'Этот логин уже занят', field: 'login' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await pool.query(
            'INSERT INTO users (login, password, fio, phone, email, role) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, login, role, fio',
            [login, hashedPassword, fio, phone, email, 'user']
        );
        
        const user = result.rows[0];
        
        // 🔥 ВЫПУСКАЕМ JWT ТОКЕН СРАЗУ ПОСЛЕ РЕГИСТРАЦИИ
        const token = jwt.sign(
            { id: user.id, role: user.role, login: user.login },
            process.env.JWT_SECRET,
            { expiresIn: '4h' } // Токен живет 4 часа (хватит на весь экзамен)
        );

        res.json({ message: 'Регистрация успешна', token, user });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

// 2. АВТОРИЗАЦИЯ
app.post('/api/login', async (req, res) => {
    const { login, password } = req.body;
    try {
        const result = await pool.query('SELECT id, login, password, role, fio FROM users WHERE login = $1', [login]);
        if (result.rows.length === 0) {
            return res.status(401).json({ message: 'Неверный логин или пароль' }); // Нет field -> глобальная ошибка
        }

        const user = result.rows[0];
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ message: 'Неверный логин или пароль' });
        }

        // 🔥 ВЫПУСКАЕМ JWT ТОКЕН
        const token = jwt.sign(
            { id: user.id, role: user.role, login: user.login },
            process.env.JWT_SECRET,
            { expiresIn: '4h' }
        );

        res.json({ 
            message: 'Успешный вход', 
            token, 
            user: { id: user.id, role: user.role, fio: user.fio } 
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

// 🔥 ЗАЩИТНЫЙ MIDDLEWARE (Проверяет JWT токен)
const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Формат: "Bearer токен_здесь"
    
    if (!token) return res.status(401).json({ message: 'Требуется авторизация' });

    jwt.verify(token, process.env.JWT_SECRET, (err, userData) => {
        if (err) return res.status(403).json({ message: 'Токен недействителен или истек' });
        req.user = userData; // Сохраняем данные юзера в запрос
        next();
    });
};

/// 3. СОЗДАНИЕ ЗАЯВКИ (С отладкой)
app.post('/api/applications', verifyToken, async (req, res) => {
    const { course_id, start_date, payment_method } = req.body;
    const user_id = req.user.id; // Берем ID из расшифрованного JWT токена

    console.log('📥 [БЭКЕНД] Получены данные для заявки:', { user_id, course_id, start_date, payment_method });

    try {
        const result = await pool.query(
            'INSERT INTO applications (user_id, course_id, start_date, payment_method) VALUES ($1, $2, $3, $4) RETURNING id',
            [user_id, course_id, start_date, payment_method]
        );
        console.log('✅ [БЭКЕНД] Заявка успешно создана в БД, ID:', result.rows[0].id);
        res.json({ message: 'Заявка успешно отправлена' });
    } catch (err) {
        // 🔥 ВАЖНО: Выводим реальную ошибку БД в консоль и в ответ, чтобы понять причину
        console.error('❌ [БЭКЕНД] Ошибка базы данных при создании заявки:', err.message);
        console.error('❌ [БЭКЕНД] Полный объект ошибки:', err);
        
        res.status(500).json({ 
            message: 'Ошибка создания заявки: ' + err.message 
        });
    }
});
// 4. ПОЛУЧЕНИЕ СВОИХ ЗАЯВОК (Тоже защищено)
app.get('/api/my-applications', verifyToken, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT a.*, c.name as course_name FROM applications a JOIN courses c ON a.course_id = c.id WHERE a.user_id = $1 ORDER BY a.created_at DESC',
            [req.user.id]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ message: 'Ошибка получения заявок' });
    }
});

// 5. АДМИНКА: Получить все заявки
app.get('/api/admin/applications', verifyToken, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Доступ запрещен' }); // 🔥 Проверка роли из токена!
    
    const { status, page = 1, limit = 10 } = req.query;
    let query = 'SELECT a.*, u.fio, c.name as course_name FROM applications a JOIN users u ON a.user_id = u.id JOIN courses c ON a.course_id = c.id';
    const params = [];
    
    if (status) {
        query += ' WHERE a.status = $1';
        params.push(status);
    }
    query += ` ORDER BY a.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, (page - 1) * limit);

    try {
        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ message: 'Ошибка получения заявок' });
    }
});

// 6. АДМИНКА: Смена статуса
app.put('/api/admin/applications/:id', verifyToken, async (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Доступ запрещен' });
    
    const { status } = req.body;
    const { id } = req.params;
    try {
        await pool.query('UPDATE applications SET status = $1 WHERE id = $2', [status, id]);
        res.json({ message: 'Статус обновлен' });
    } catch (err) {
        res.status(500).json({ message: 'Ошибка обновления' });
    }
});

// 🔥 ПОЛУЧЕНИЕ ОТЗЫВОВ ПОЛЬЗОВАТЕЛЯ
app.get('/api/my-reviews', verifyToken, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT r.*, a.start_date, c.name as course_name FROM reviews r JOIN applications a ON r.application_id = a.id JOIN courses c ON a.course_id = c.id WHERE r.user_id = $1 ORDER BY r.created_at DESC',
            [req.user.id]
        );
        res.json(result.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Ошибка получения отзывов' });
    }
});

// 🔥 СОЗДАНИЕ ОТЗЫВА (только для завершённых заявок!)
app.post('/api/reviews', verifyToken, async (req, res) => {
    const { application_id, rating, comment } = req.body;
    const user_id = req.user.id;

    // Проверяем, что заявка принадлежит пользователю И имеет статус "Обучение завершено"
    try {
        const checkApp = await pool.query(
            'SELECT status FROM applications WHERE id = $1 AND user_id = $2',
            [application_id, user_id]
        );

        if (checkApp.rows.length === 0) {
            return res.status(404).json({ message: 'Заявка не найдена' });
        }

        if (checkApp.rows[0].status !== 'Обучение завершено') {
            return res.status(403).json({ message: 'Отзыв можно оставить только после завершения обучения' });
        }

        // Проверяем, нет ли уже отзыва
        const existingReview = await pool.query(
            'SELECT id FROM reviews WHERE application_id = $1',
            [application_id]
        );
        if (existingReview.rows.length > 0) {
            return res.status(400).json({ message: 'Отзыв на эту заявку уже оставлен' });
        }

        // Вставляем отзыв
        await pool.query(
            'INSERT INTO reviews (user_id, application_id, rating, comment) VALUES ($1, $2, $3, $4)',
            [user_id, application_id, rating, comment]
        );

        res.json({ message: 'Отзыв успешно добавлен' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Ошибка сервера' });
    }
});

app.listen(3000, () => console.log('🚀 Сервер запущен на http://localhost:3000'));