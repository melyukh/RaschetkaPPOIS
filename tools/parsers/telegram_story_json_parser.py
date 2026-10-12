import json
import os
import psycopg
from dotenv import load_dotenv
from typing import List, Tuple, Any
import re
from datetime import datetime
from pathlib import Path


load_dotenv()

Q_INFO = re.compile(r"Тема\s+(\d+)\s*(?:\(([^)]*)\))?\s*\nБилет:\s*(\d+)")
Q_NUMBER = re.compile(r"Вопрос:\s*(\d+)")
Q_NUMBER_throwing_PREDICATE = re.compile("")
QUESTION = re.compile(r"^\s*/\s*\d+\s*\n\n(.*)$", re.S)

conn = psycopg.connect(
    host=os.getenv("DB_HOST", "localhost"),
    port=int(os.getenv("DB_OUTER_PORT", "5067")),
    dbname=os.getenv("DB_NAME", "questions_data"),
    user=os.getenv("DB_USER", "dzhyarik"),
    password=os.getenv("DB_PASSWORD", "195038Dzhyar")
)

def clean_option(text: str) -> str:
    text = re.sub(r"^\s*(?:\d+\s*)?\.\s*", "", text)   # ". " или "2. " в начале
    return text.replace("✓", "").strip()

def load_question(
    conn,
    question_text: str,
    question_theme: int, 
    question_ticket: int,
    question_number: int,
    question_source: str,
    question_photo_url: str | None,
    explanation: str | None,
    appearance_time: datetime,
    q_answers: List[Tuple[str, bool]]
) -> None:
    with conn.transaction():
        with conn.cursor() as cursor:
            cursor.execute(
                """
                    INSERT INTO questions(
                        question_text,
                        question_theme, 
                        question_ticket,
                        question_number,
                        question_source,
                        question_photo_url,
                        explanation,
                        appearance_time 
                    ) 
                    VALUES(
                        %s, %s, %s, %s, %s, %s, %s, %s
                    )
                    RETURNING 
                        question_theme, 
                        question_ticket,
                        question_number;
                """,
                (
                    question_text,
                    question_theme, 
                    question_ticket,
                    question_number,
                    question_source,
                    question_photo_url,
                    explanation,
                    appearance_time
                )
            )
            row = cursor.fetchone()
            theme, ticket, number = row
            cursor.executemany(
                """
                    INSERT INTO question_answers(
                        question_theme, 
                        question_ticket,
                        question_number,
                        question_source,
                        answer,
                        is_correct,
                        appearance_time
                    )
                    VALUES(
                        %s, %s, %s, %s, %s, %s, %s
                    );
                """,
                ([(theme, ticket, number, question_source, answer, is_correct, appearance_time) for answer, is_correct in q_answers])
            )

def load_photo(
    path: str,
    photo_url: str | None
) -> None:
    pass

def parse_message(
    msg: dict
) -> dict[str, Any] | None:
    result: dict[str, Any] = {}
    answers = []
    if msg.get("type") != "message" or msg.get("from") != "PassDrive":
        return None
    entities = msg.get("text_entities", [])
    if not entities:
        return None
    
    for entity in entities:
        text, kind = entity["text"], entity["type"]
        if not text.strip():
            continue
        
        if info := Q_INFO.search(text): #поправить на regex - получаем тему автора и билет
            result["theme"], result["source"], result["ticket"] = int(info[1]), info[2], int(info[3])
        elif number := Q_NUMBER.search(text): #поправить на regex - получаем вопрос и его номер
            result["number"] = int(number[1])
        elif q := QUESTION.match(text):
            result["question"] = q[1].strip()
        elif text.strip().isdigit(): 
            continue
        elif ...:
            if text := clean_option(text):
                answers.append((text, kind == "underline"))

    result["answers"] = answers
    result["photo"] = msg.get("photo", None)

    required = ("theme", "ticket", "number", "question")
    if not all(k in result for k in required):
        return None
    if not any(ok for _, ok in answers):
        return None
    
    return result

def parse_file(
        path: str
) -> None:
    pure_path = Path(path)
    with pure_path.expanduser().open('rt') as file:
        js = json.load(file)
        for message in js.get("messages"):
            result = parse_message(message)
            if result is None:
                continue
            load_question(
                conn,
                question_text=result["question"],
                question_theme=result["theme"],
                question_ticket=result["ticket"],
                question_number=result["number"],
                question_source= "Not defined",
                question_photo_url=result.get("photo"),
                explanation=result.get("explanation"),
                appearance_time= datetime.now(),
                q_answers=result["answers"])

print(conn)
parse_file('~/laby/RaschetkaPPOIS/parsed_data/result.json')