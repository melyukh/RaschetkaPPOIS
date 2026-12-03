-- SQLBook: Code
-- часть миграции photo_url : добавили колонку, которую теперь будем возвращать вместо url. Подставляться в s3 ,eltn gfnnthy {url_до_бакета}/photo_key
BEGIN;

ALTER TABLE questions ADD COLUMN IF NOT EXISTS photo_key text;
UPDATE questions SET photo_key = question_photo_url WHERE question_photo_url IS NULL;

UPDATE questions
SET photo_key = substr(question_photo_url, length('http://localhost:8333/pdd/') + 1)
WHERE question_photo_url LIKE 'http://localhost:8333/pdd/%';

COMMIT;