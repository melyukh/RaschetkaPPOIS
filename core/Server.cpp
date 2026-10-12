#include <httplib.h>
#include <iostream>
#include <mutex>
#include <string>

#include "DTO/DTO.hpp"
#include "Converters/JsonConverter.hpp"
#include "Server.hpp"

int main() {
    // Строку подключения лучше брать из переменной окружения
    const char* connEnv = std::getenv("QUIZ_DB");
    std::string connInfo = connEnv ? connEnv
        : "dbname=quiz user=me password=secret host=localhost";

    QuestionReader reader{connInfo};
    std::mutex dbMutex;  // pqxx::connection не потокобезопасен

    httplib::Server svr;

    // CORS для фронтенда на другом порту
    svr.set_pre_routing_handler([](const httplib::Request&, httplib::Response& res) {
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_header("Access-Control-Allow-Methods", "GET, OPTIONS");
        res.set_header("Access-Control-Allow-Headers", "Content-Type");
        return httplib::Server::HandlerResponse::Unhandled;
    });
    svr.Options(R"(/api/.*)", [](const httplib::Request&, httplib::Response& res) {
        res.status = 204;
    });

    // Вспомогательная функция: отправить JSON и ошибку
    auto sendJson = [](httplib::Response& res, const json& body, int status = 200) {
        res.status = status;
        res.set_content(body.dump(), "application/json; charset=utf-8");
    };
    auto sendError = [&sendJson](httplib::Response& res, int status, const std::string& msg) {
        sendJson(res, json{{"error", msg}}, status);
    };

    // GET /api/questions?theme=1[&ticket=3]
    svr.Get("/api/questions", [&](const httplib::Request& req, httplib::Response& res) {
        if (!req.has_param("theme")) {
            return sendError(res, 400, "parameter 'theme' is required");
        }
        try {
            int theme = std::stoi(req.get_param_value("theme"));

            std::vector<QuestionResult> result;
            {
                std::lock_guard<std::mutex> lock{dbMutex};
                if (req.has_param("ticket")) {
                    int ticket = std::stoi(req.get_param_value("ticket"));
                    result = reader.GetQuestions(theme, ticket);
                } else {
                    result = reader.GetQuestions(theme);
                }
            }

            json body = json::array();
            for (const auto& qr : result) {
                body.push_back(QuestionResultToJson(qr));
            }
            sendJson(res, body);
        } catch (const std::invalid_argument&) {
            sendError(res, 400, "theme and ticket must be integers");
        } catch (const std::exception& e) {
            sendError(res, 500, e.what());
        }
    });

    const char*  port = std::getenv("BACKEND_CONTAINER_PORT");
    std::cout << "Listening on http://localhost:" << (port ? port : "8080") << "\n";
    svr.listen("0.0.0.0", (port ? std::stoi(port) : 8080));
}