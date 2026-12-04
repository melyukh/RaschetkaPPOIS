# RaschetkaPPOIS — тренажёр ПДД

Клиент-серверное веб-приложение для подготовки к теоретическому экзамену по правилам дорожного движения: вопросы по темам и билетам, иллюстрации, проверка ответов и пояснения.

## Возможности

- 7 тем ПДД, по 10 билетов в каждой (около 410 вопросов в базе).
- Вопрос с вариантами ответа, иллюстрацией, проверкой правильности и пояснением.
- Импорт вопросов из Telegram-экспорта (Python-парсер) и SQL-сиды.
- Хранение изображений в S3-совместимом SeaweedFS.
- Запуск всего стека одной командой через Docker Compose.

## Архитектура

```text
Браузер ──► Nginx (frontend, :8300)
              ├── /api/   ──► Backend (C++) ──► PostgreSQL
              └── /media/ ──► SeaweedFS (S3, bucket с изображениями)
```

| Компонент | Технологии | Назначение |
|-----------|------------|-----------|
| `core/` | C++17, CMake, cpp-httplib, libpqxx, nlohmann/json | REST API: Server → QuestionReader → DTO → JsonConverter |
| `frontend/` | HTML, CSS, JavaScript, Nginx | UI, статика, reverse-proxy на `/api/` и `/media/` |
| `db/` | PostgreSQL 15 | `schema/` — таблицы и функции, `init_insertion/` — вопросы по темам, `migrations/` — миграции |
| `seaweedfs/` | SeaweedFS (master, volume, filer, s3) | Хранилище изображений |
| `tools/parsers/` | Python, psycopg | Импорт вопросов из Telegram JSON |
| `info/` | JSON, PNG | Пример формата данных, структура проекта |

## API

`GET /api/questions?theme=<N>[&ticket=<M>]`

- `theme` — обязательный, номер темы (1–7).
- `ticket` — необязательный, номер билета.
- Ответ: JSON-массив вопросов с вариантами ответов (`is_correct`), `explanation`, `photo_url`.
- Ошибки: `400` — отсутствует/некорректный параметр, `500` — внутренняя ошибка.

Пример формата — `info/example.json`.

## База данных

- `questions` — текст, тема, билет, номер, источник, URL фото, пояснение.
- `question_answers` — варианты ответа и признак `is_correct`, связь 1:N с `questions` (`ON UPDATE/DELETE CASCADE`).
- Уникальность вопроса: `(question_source, question_theme, question_ticket, question_number)`.
- Функция `add_q(...)` — идемпотентное добавление вопроса вместе с ответами.

## Быстрый старт

1. Скопируйте `.env.example` в `.env` и заполните значения.
2. Сгенерируйте S3-ключи (`openssl rand -hex 20` и `openssl rand -hex 32`), создайте `seaweedfs/s3.json` по образцу `seaweedfs/s3.example.json`; ключи должны совпадать с `.env`.
3. Запустите:

```bash
docker compose build backend frontend
docker compose up -d master volume filer s3
# создать bucket и загрузить изображения (см. build-guide.md)
docker compose up -d
```

4. Откройте `http://localhost:8300`.

Подробная пошаговая инструкция (S3, загрузка изображений, проверки, отладка) — в [build-guide.md](build-guide.md).

Остановка без потери данных: `docker compose down`. Не используйте `down -v`, если не хотите удалить volumes.

## Импорт вопросов

```bash
pip install -r requirements/requirements.txt
python tools/parsers/telegram_story_json_parser.py
```

Параметры подключения к БД задаются через переменные окружения (`DB_HOST`, `DB_OUTER_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`).

## Структура репозитория

```text
core/        backend на C++
frontend/    веб-интерфейс и конфигурация Nginx
db/          схема, данные, миграции
seaweedfs/   конфигурация S3-хранилища
tools/       парсеры и утилиты
info/        примеры и схемы
```

## Планы развития

- Режим экзамена с таймером и статистика ошибок.
- Авторизация и история прохождения.
- Тесты и CI.
- Админ-панель для управления вопросами.
