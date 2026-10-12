#pragma once

#include <optional>
#include <string>
#include <vector>
#include <pqxx/pqxx>
#include <nlohmann/json.hpp>

using json = nlohmann::json;
// Строка таблицы questions
struct Question {
    std::string text;
    int theme = 0;
    int ticket = 0;
    int number = 0;
    std::optional<std::string> source;
    std::optional<std::string> photo_url;
    std::optional<std::string> explanation;
};

// Строка таблицы question_answers
struct Answer {
    std::string text;
    bool is_correct = false;
};

// Результат выборки: вопрос и все его варианты ответов
struct QuestionResult {
    Question question;
    std::vector<Answer> answers;
};

class QuestionReader {
public:
    explicit QuestionReader(const std::string& connInfo);

    // Все вопросы указанной темы
    std::vector<QuestionResult> GetQuestions(int theme);

    // Все вопросы указанного билета внутри темы
    std::vector<QuestionResult> GetQuestions(int theme, int ticket);

private:
    static std::vector<QuestionResult> ToResults(const pqxx::result& res);

    pqxx::connection conn_;
};
