cmake_minimum_required(VERSION 3.16)
project(quiz_server CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(PkgConfig REQUIRED)
pkg_check_modules(PQXX REQUIRED IMPORTED_TARGET libpqxx)

add_executable(server
    Server.cpp
    DTO/DTO.cpp
    Converters/JsonConverter.cpp
)

target_include_directories(server PRIVATE
    core
    core/DTO
    core/Converters
)

target_link_libraries(server PRIVATE PkgConfig::PQXX pq pthread)