#pragma once

#include <nlohmann/json.hpp>
#include "../DTO/DTO.hpp"

nlohmann::json AnswerToJson(const Answer answer);

nlohmann::json QuestionResultToJson(const QuestionResult qr);