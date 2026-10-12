-- SQLBook: Code for tables 
CREATE TABLE IF NOT EXISTS questions
(
    question_text TEXT NOT NULL,

    question_theme INT NOT NULL,
    question_ticket INT NOT NULL,
    question_number INT NOT NULL, 

    question_source TEXT,

    question_photo_url TEXT,

    explanation TEXT,

    appearance_time TIMESTAMP,

    CONSTRAINT unique_question_ticket_and_theme UNIQUE(
        question_source, 
        question_theme, 
        question_ticket, 
        question_number
    )
);