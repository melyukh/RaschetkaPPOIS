#include "DTO.hpp"

#include <utility>

// Общая часть запроса..
// IS NOT DISTINCT FROM корректно сравнивает NULL-значения (source допускает NULL).
const std::string kSelectPart =
    "SELECT q.question_text, q.question_theme, q.question_ticket, q.question_number, "
    "       q.question_source, q.question_photo_url, q.explanation,"
    "       a.answer, a.is_correct "
    "FROM questions q "
    "JOIN question_answers a "
    "  ON  a.question_theme   = q.question_theme "
    "  AND a.question_ticket  = q.question_ticket "
    "  AND a.question_number  = q.question_number "
    "  AND a.question_source IS NOT DISTINCT FROM q.question_source ";

// Сортировка по всему ключу вопроса, чтобы строки одного вопроса шли подряд.
const std::string kOrderPart =
    " ORDER BY q.question_theme, q.question_ticket, q.question_number, "
    "          q.question_source, a.answer";

bool isSameQuestion(const Question& a, const Question& b) {
    return a.theme == b.theme
        && a.ticket == b.ticket
        && a.number == b.number
        && a.source == b.source;
}


QuestionReader::QuestionReader(const std::string& connInfo)
    : conn_{connInfo} {}

std::vector<QuestionResult> QuestionReader::GetQuestions(int theme) {
    pqxx::work txn{conn_};
    pqxx::result res = txn.exec_params(
        kSelectPart + "WHERE q.question_theme = $1" + kOrderPart,
        theme
    );
    txn.commit();
    return ToResults(res);
}

std::vector<QuestionResult> QuestionReader::GetQuestions(int theme, int ticket) {
    pqxx::work txn{conn_};
    pqxx::result res = txn.exec_params(
        kSelectPart + "WHERE q.question_theme = $1 AND q.question_ticket = $2" + kOrderPart,
        theme, ticket
    );
    txn.commit();
    return ToResults(res);
}

std::vector<QuestionResult> QuestionReader::ToResults(const pqxx::result& res) {
    std::vector<QuestionResult> out;

    for (const auto& row : res) {
        Question q{
            row["question_text"].as<std::string>(),
            row["question_theme"].as<int>(),
            row["question_ticket"].as<int>(),
            row["question_number"].as<int>(),
            row["question_source"].as<std::optional<std::string>>(),
            row["question_photo_url"].as<std::optional<std::string>>(),
            row["explanation"].as<std::optional<std::string>>()
        };

        // Строки отсортированы по ключу, поэтому новый вопрос начинается,
        // когда ключ отличается от предыдущей строки.
        if (out.empty() || !isSameQuestion(out.back().question, q)) {
            out.push_back(QuestionResult{std::move(q), {}});
        }

        // Для вопроса без ответов поля answer будут NULL
        if (!row["answer"].is_null()) {
            out.back().answers.push_back(Answer{
                row["answer"].as<std::string>(),
                row["is_correct"].as<bool>()
            });
        }
    }

    return out;
}
