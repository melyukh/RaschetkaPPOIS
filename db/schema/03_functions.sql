-- Базовый URL хранилища SeaweedFS (S3). Имя бакета задаётся только здесь.
CREATE OR REPLACE FUNCTION photo_base_url()
RETURNS TEXT AS $$
    SELECT 'https://s3.example.com/bucket/'::TEXT
$$ LANGUAGE sql IMMUTABLE;

-- Помощник для добавления вопроса вместе с ответами.
-- a: массив ответов, c: номер правильного ответа (с 1).
-- p: путь к фото внутри бакета (например 'signs/2.1.png'), в БД сохраняется полный URL.
-- Повторный запуск не создаёт дублей.
DROP FUNCTION IF EXISTS add_q(INT, INT, INT, TEXT, TEXT, TEXT[], INT);
DROP FUNCTION IF EXISTS add_q(INT, INT, INT, TEXT, TEXT, TEXT[], INT, TEXT);
CREATE OR REPLACE FUNCTION add_q(t INT, k INT, n INT, q TEXT, e TEXT, a TEXT[], c INT, p TEXT DEFAULT NULL)
RETURNS VOID AS $$
DECLARE cnt INT;
BEGIN
    INSERT INTO questions(question_text, question_theme, question_ticket, question_number, question_source, question_photo_url, explanation, appearance_time)
    VALUES (q, t, k, n, 'ai_generated', CASE WHEN p IS NULL THEN NULL ELSE photo_base_url() || p END, e, NOW())
    ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS cnt = ROW_COUNT;
    IF cnt = 1 THEN
        INSERT INTO question_answers(question_theme, question_ticket, question_number, question_source, answer, is_correct, appearance_time)
        SELECT t, k, n, 'ai_generated', x, i = c, NOW() FROM unnest(a) WITH ORDINALITY AS u(x, i);
    END IF;
END $$ LANGUAGE plpgsql;
