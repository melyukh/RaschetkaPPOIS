#include "JsonConverter.hpp"

using json = nlohmann::json; 

json AnswerToJson(const Answer answer)
{
    json result;
    result["text"] = answer.text;
    result["is_correct"] = answer.is_correct;
    return result;
}

json QuestionResultToJson(const QuestionResult qr)
{
    json result;
    result["question"] = qr.question.text;
    result["theme"] = qr.question.theme;
    result["ticket"] = qr.question.ticket;
    result["number"] = qr.question.number;
    result["source"] = qr.question.source ? json(*qr.question.source) : json(nullptr);
    result["photo_key"] = qr.question.photo_key ? json(*qr.question.photo_key) : json(nullptr);
    result["explanation"] = qr.question.explanation ? json(*qr.question.explanation) : json(nullptr);
    result["answers"] = json::array();

    for(const auto& answer: qr.answers)
    {
        result["answers"].push_back(AnswerToJson(answer));
    }

    return result;
}