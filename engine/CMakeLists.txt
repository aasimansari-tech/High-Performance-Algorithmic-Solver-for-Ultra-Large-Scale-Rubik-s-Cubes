cmake_minimum_required(VERSION 3.16)
project(RCube LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_library(rcube_core
    src/cube.cpp
    src/solver.cpp
)
target_include_directories(rcube_core PUBLIC ${CMAKE_CURRENT_SOURCE_DIR}/include)
if(MSVC)
    target_compile_options(rcube_core PRIVATE /W4 /O2)
else()
    target_compile_options(rcube_core PRIVATE -Wall -Wextra -Wpedantic -O3)
endif()

add_executable(rcube_cli src/main.cpp)
target_link_libraries(rcube_cli PRIVATE rcube_core)

enable_testing()
add_executable(rcube_tests tests/test_rcube.cpp)
target_link_libraries(rcube_tests PRIVATE rcube_core)
add_test(NAME rcube_unit_tests COMMAND rcube_tests)
