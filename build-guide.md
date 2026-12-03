# Build & Run Guide

Инструкция для локального запуска проекта через Docker Compose, SeaweedFS S3 и загрузку изображений.

## 0. Структура проекта

Команды выполняются из корня репозитория — там, где лежит основной `docker-compose.yaml`. Вот список файлов необходимыз непосредственно для сборки

```text
RaschetkаPPOIS/
├── docker-compose.yaml
├── .env
├── db/
│   ├── schema/
│   ├── init_insertion/
│   └── migrations/
├── core/
│   ├── Dockerfile
│   └── CMakeList.txt
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf.template
│   ├── index.html
│   ├── app.js
│   └── style.css
├── seaweedfs/
│   ├── seaweedfs-compose.yaml
│   ├── s3.json
│   └── public-read-policy.json
└── data/signs/
```

`data/signs/` — пример локальной папки с изображениями. Если фактический путь другой, укажи его в команде `aws s3 sync`.

Проверьте, что Docker запущен:

```bash
docker version
docker compose version
```

## 1. Настройка `.env`

В корне проекта должен быть `.env`. Пример переменных, используемых Compose:

```dotenv
# PostgreSQL
POSTGRES_OUTER_PORT=5432
POSTGRES_CONTAINER_PORT=5432
PG_DATA_USER=postgres
PG_DATA_PASSWORD=change_me
PG_DATA_DB=raschet

# Backend
CORE_OUTER_PORT=8080
CORE_CONTAINER_PORT=8080

# Frontend
FRONTEND_OUTER_PORT=8300

# SeaweedFS S3
S3_BUCKET=photos-pdd
S3_ACCESS_KEY=your_access_key
S3_SECRET_KEY=your_secret_key
S3_ENDPOINT=http://127.0.0.1:8333
S3_PROXY_ENDPOINT=http://s3:8333
```

Укажите реальные значения проекта. Не добавляйте `.env` с секретами в Git.

Учитывайте различие между двумя endpoint:
- `S3_ENDPOINT=http://127.0.0.1:8333` — для AWS CLI, запущенного на компьютере.
- `S3_PROXY_ENDPOINT=http://s3:8333` — для Nginx frontend внутри Docker-сети.

`localhost` внутри контейнера указывает на сам контейнер. Для связи frontend → SeaweedFS используется Docker DNS-имя сервиса `s3`.

Имя bucket должно соответствовать правилам S3: используйте `photos-pdd`, а не `photos_pdd`.

Перед запуском проверь, что сервис `frontend` в основном Compose-файле получает `S3_BUCKET` и `S3_PROXY_ENDPOINT`, а Nginx template использует их в `location /media/`. Для текущей схемы `S3_PROXY_ENDPOINT` внутри Docker должен быть `http://s3:8333`.

## 2. Создание конфигурации S3 (`s3.json`)

До запуска SeaweedFS создайте файл `seaweedfs/s3.json` в каталоге `seaweedfs` проекта.

Сначала сгенерируйте ключи в терминале с помощью OpenSSL:

```bash
# Access key
openssl rand -hex 20

# Secret key
openssl rand -hex 32
```

Сохраните оба значения. Они понадобятся в двух местах: в `seaweedfs/s3.json` и в корневом `.env`. Используйте одну и ту же пару ключей в обоих файлах. Не генерируйте новые ключи при каждом запуске — иначе credentials в приложении и S3-конфигурации перестанут совпадать.

Создайте `seaweedfs/s3.json` по шаблону:

```json
{
  "identities": [
    {
      "name": "airflow",
      "credentials": [
        {
          "accessKey": "ВСТАВЬТЕ_СГЕНЕРИРОВАННЫЙ_ACCESS_KEY",
          "secretKey": "ВСТАВЬТЕ_СГЕНЕРИРОВАННЫЙ_SECRET_KEY"
        }
      ],
      "actions": ["Admin", "Read", "Write", "List", "Tagging"]
    }
  ]
}
```

Замените значения `accessKey` и `secretKey` на сгенерированные строки. Имя identity `airflow` оставьте таким, каким оно ожидается в конфигурации проекта, либо согласованно измените его во всех местах, где оно используется.

В корневом `.env` укажите **эту же пару значений**:

```dotenv
S3_ACCESS_KEY=ВСТАВЬТЕ_ТОТ_ЖЕ_ACCESS_KEY
S3_SECRET_KEY=ВСТАВЬТЕ_ТОТ_ЖЕ_SECRET_KEY
```

Проверьте, что файл `seaweedfs/s3.json` подключён к контейнеру S3 в `docker-compose.yaml` как конфигурационный файл и что путь внутри контейнера соответствует параметру запуска SeaweedFS. Само наличие файла на диске не означает, что SeaweedFS автоматически его прочитает.

Не добавляйте `s3.json` с реальными ключами в Git. Добавьте его в `.gitignore` либо используйте отдельный шаблон `s3.example.json` без секретов для репозитория.

## 3. Сборка Docker-образов

Соберите backend и frontend, пока не запуская приложение:

```bash
docker compose build backend frontend
```

Полная пересборка frontend без build cache:

```bash
docker compose build --no-cache frontend
```

Если Docker Hub отвечает `TLS handshake timeout`, это проблема скачивания базового образа. Проверить отдельно:

```bash
docker pull nginx:1.27-alpine
```

Не переходите к запуску приложения, пока сборка не завершилась успешно.

## 4. Запуск только SeaweedFS

Сначала запустите хранилище, чтобы создать bucket и загрузить изображения до запуска frontend/backend:

```bash
docker compose up -d master volume filer s3
```

Проверьте контейнеры:

```bash
docker compose ps
docker compose logs --tail=100 s3
```

Проверьте, что S3 endpoint отвечает:

```bash
curl -i http://127.0.0.1:8333/
```

S3 API может вернуть `403` на корневой URL, если требуется авторизация. Это само по себе не доказывает, что сервис недоступен; далее проверяем авторизованным AWS CLI.

## 5. Подготовка AWS CLI

Проверьте наличие AWS CLI:

```bash
aws --version
```

Для Bash / zsh передай AWS credentials из `.env` в текущий терминал:

```bash
export AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY"
export AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY"
export AWS_DEFAULT_REGION="us-east-1"
```

Если переменные из `.env` автоматически не загружены в текущий shell, задайте их вручную из своего `.env`. Не публикуйте секреты в логах и не коммить их.

Для Windows PowerShell:

```powershell
$env:AWS_ACCESS_KEY_ID = "your_access_key"
$env:AWS_SECRET_ACCESS_KEY = "your_secret_key"
$env:AWS_DEFAULT_REGION = "us-east-1"
```

Во всех командах используется `--no-cli-pager`, чтобы AWS CLI не открывал интерактивный просмотрщик `less`. Если он всё же открылся, нажми `q` для выхода.

## 6. Создание bucket

Проверьте, существует ли bucket и доступен ли он текущим credentials:

```bash
aws --no-cli-pager --endpoint-url "$S3_ENDPOINT" \
  s3api head-bucket --bucket "$S3_BUCKET"
```

Если bucket уже существует и доступен, перейдите к загрузке.

Если bucket ещё не создан, выполните:

```bash
aws --no-cli-pager --endpoint-url "$S3_ENDPOINT" \
  s3 mb "s3://$S3_BUCKET"
```

Если команда сообщает, что bucket уже существует, не удаляйте его: пропустите создание и продолжайте. Если `head-bucket` или `mb` возвращает ошибку авторизации, проверьте `S3_ACCESS_KEY`, `S3_SECRET_KEY` и конфигурацию `s3.json`.

## 7. Загрузка изображений в S3 по нужному ключу

В приложении `photo_key` — это ключ объекта относительно bucket.

Например:

```text
photo_key = signs/1-10.png
```

Значит, объект должен лежать по ключу:

```text
s3://photos-pdd/signs/1-10.png
```

Загрузите содержимое локальной папки `signs` в префикс `signs/`:

```bash
aws --no-cli-pager --endpoint-url "$S3_ENDPOINT" \
  s3 sync ./data/signs/ "s3://$S3_BUCKET/signs/"
```

Если папка находится в другом месте, заменитете `./data/signs/` на фактический путь. Например:

```bash
aws --no-cli-pager --endpoint-url "$S3_ENDPOINT" \
  s3 sync "$HOME/laby/RaschetkаPPOIS/data/signs/" "s3://$S3_BUCKET/signs/"
```

Соответствие путей:

| Локальный файл | S3 object key | Значение `photo_key` |
|---|---|---|
| `data/signs/1-10.png` | `signs/1-10.png` | `signs/1-10.png` |
| `data/signs/1.1.2.png` | `signs/1.1.2.png` | `signs/1.1.2.png` |

Не добавляйте `photos-pdd/` в `photo_key`: имя bucket подставляется Nginx-конфигурацией.

Проверьте список:

```bash
aws --no-cli-pager --endpoint-url "$S3_ENDPOINT" \
  s3 ls "s3://$S3_BUCKET/signs/"
```

Проверьте конкретный объект:

```bash
aws --no-cli-pager --endpoint-url "$S3_ENDPOINT" \
  s3api head-object --bucket "$S3_BUCKET" --key "signs/1-10.png"
```

Если `head-object` возвращает `404`, объект отсутствует именно под этим ключом: проверьте имя, регистр символов, расширение и путь загрузки. Повторный `sync` можно запускать после исправления пути; уже загруженные неизменившиеся файлы обычно повторно не передаются.

### Доступ на чтение изображений

Nginx проксирует запросы к S3, но сам по себе не подписывает их S3 credentials. Поэтому SeaweedFS должен разрешать анонимное чтение объектов, которые приложение показывает в браузере.

Не помещайте `S3_ACCESS_KEY` и `S3_SECRET_KEY` в `config.js`, `app.js` или другие frontend-файлы.

Если запрос через frontend возвращает `403 AccessDenied`, проверьте настройки анонимного чтения / bucket policy в используемой конфигурации SeaweedFS. Конкретный способ настройки зависит от версии SeaweedFS и содержимого `s3.json`. `403` в этом случае означает отказ в доступе со стороны S3, а не проблему маршрутизации Nginx.

## 8. Запуск приложения

Когда образы собраны, SeaweedFS запущен, bucket создан, а изображения загружены и проверены, запустите приложение:

```bash
docker compose up -d
```

По зависимостям Compose должны запуститься PostgreSQL, `postgres-init`, backend и frontend. `postgres-init` выполняет SQL из каталогов `db/schema`, `db/init_insertion` и `db/migrations`; backend зависит от успешного завершения инициализации БД.

Проверьте состояние:

```bash
docker compose ps
```

Если сервис не запустился, посмотрите логи:

```bash
docker compose logs --tail=150 postgres
docker compose logs --tail=150 postgres-init
docker compose logs --tail=150 backend
docker compose logs --tail=150 frontend
docker compose logs --tail=150 s3
```

Логи frontend/backend в реальном времени:

```bash
docker compose logs -f frontend backend
```

## 9. Проверка после запуска

### 8.1. Конфигурация frontend

Откройте:

```text
http://localhost:8300/config.js
```

В Docker ожидается:

```javascript
window.API_BASE = "";
window.MEDIA_BASE = "/media";
```

Если frontend опубликован на другом порту, используйте `FRONTEND_OUTER_PORT` из `.env`.

### 8.2. API через frontend

```bash
curl -i "http://localhost:8300/api/questions?theme=1&ticket=1"
```

Браузер обращается к frontend origin, а Nginx внутри Docker проксирует запрос к backend по адресу `http://backend:<CORE_CONTAINER_PORT>`.

Не задавайте браузерный `API_BASE` как `http://localhost:8080`: это отправит запрос напрямую к backend и может вызвать CORS.

### 8.3. Картинка через frontend

```bash
curl -I "http://localhost:8300/media/signs/1-10.png"
```

Ожидаемый результат — `HTTP/1.1 200 OK` и `Content-Type: image/png`.

Проверьте изображение также в браузере:

```text
http://localhost:8300/media/signs/1-10.png
```

### 8.4. Проверка приложения

Откройте:

```text
http://localhost:8300
```

В DevTools → Network проверь:
- запросы вопросов идут на `localhost:8300/api/...`, а не на `localhost:8080`;
- картинки идут на `localhost:8300/media/...`;
- запросы к картинкам возвращают `200`.

## 10. Повторный запуск и остановка

Для повторного запуска выполните:

```bash
docker compose up -d
```

Для остановки контейнеров без удаления данных выполните:

```bash
docker compose down
```

Обычный `down` сохраняет именованные Docker volumes с данными PostgreSQL и SeaweedFS.

**Не выполняйте `docker compose down -v`, если не хотите удалить volumes с данными.**

После изменения frontend выполните:

```bash
docker compose build frontend
docker compose up -d --force-recreate frontend
```

После изменения backend выполните:

```bash
docker compose build backend
docker compose up -d --force-recreate backend
```

## 11. Краткая последовательность чистого развёртывания

Из корня репозитория, после заполнения `.env`:

```bash
# 1. Сгенерировать ключи и создать seaweedfs/s3.json
openssl rand -hex 20  # accessKey
openssl rand -hex 32  # secretKey
# Вставить одну и ту же пару в seaweedfs/s3.json и .env

# 2. Собрать образы приложения
docker compose build backend frontend

# 3. Поднять только SeaweedFS
docker compose up -d master volume filer s3

# 4. Экспортировать S3 credentials в текущий Bash/zsh shell
export AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY"
export AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY"
export AWS_DEFAULT_REGION="us-east-1"

# 5. Создать bucket (если уже существует — пропустить)
aws --no-cli-pager --endpoint-url "$S3_ENDPOINT" \
  s3 mb "s3://$S3_BUCKET"

# 6. Загрузить изображения
aws --no-cli-pager --endpoint-url "$S3_ENDPOINT" \
  s3 sync ./data/signs/ "s3://$S3_BUCKET/signs/"

# 7. Проверить список объектов
aws --no-cli-pager --endpoint-url "$S3_ENDPOINT" \
  s3 ls "s3://$S3_BUCKET/signs/"

# 8. Запустить приложение
docker compose up -d

# 9. Проверить состояние сервисов
docker compose ps

# 10. Проверить изображение через frontend
curl -I "http://localhost:${FRONTEND_OUTER_PORT:-8300}/media/signs/1-10.png"
```

Примечание: `s3 mb` выдаст ошибку, если bucket уже существует. В этом случае не удаляй bucket — пропустите создание и продолжайте с `s3 sync`.
