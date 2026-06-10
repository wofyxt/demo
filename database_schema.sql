-- ==========================================
-- СКРИПТ СОЗДАНИЯ ТАБЛИЦ ДЛЯ БАЗЫ ДАННЫХ
-- ==========================================

-- 1. Таблица пользователей
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    login VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL, -- 255 символов достаточно для bcrypt хеша
    fio VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'admin'))
);

-- 2. Таблица курсов
CREATE TABLE IF NOT EXISTS courses (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL
);

-- 3. Таблица заявок
CREATE TABLE IF NOT EXISTS applications (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    course_id INT REFERENCES courses(id) ON DELETE CASCADE,
    start_date VARCHAR(20) NOT NULL, 
    payment_method VARCHAR(50) CHECK (payment_method IN ('cash', 'phone_transfer')),
    status VARCHAR(50) DEFAULT 'Новая' CHECK (status IN ('Новая', 'Идет обучение', 'Обучение завершено')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Таблица отзывов
CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    application_id INT REFERENCES applications(id) ON DELETE CASCADE,
    rating INT CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, application_id) -- Запрещаем оставлять два отзыва на одну заявку
);


-- Вставляем курсы строго с ID 1, 2, 3 (как в ТЗ и в HTML)
-- Если вы всё же хотите "Курс 1, Курс 2", просто замените текст в кавычках ниже
INSERT INTO courses (id, name) VALUES 
(1, 'Курс 1'),
(2, 'Курс 2'),
(3, 'Курс 3');