-- SQLBook: Code
CREATE TABLE IF NOT EXISTS question_answers
(   
    question_theme INT NOT NULL,
    question_ticket INT NOT NULL,
    question_number INT NOT NULL,
    question_source TEXT NOT NULL,

    answer TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL,

    appearance_time TIMESTAMP,

    CONSTRAINT fk_question_test
    FOREIGN KEY (question_source, question_theme, question_ticket, question_number)
    REFERENCES questions(
        question_source,
        question_theme, 
        question_ticket, 
        question_number
    )
        ON UPDATE CASCADE
        ON DELETE CASCADE
);
