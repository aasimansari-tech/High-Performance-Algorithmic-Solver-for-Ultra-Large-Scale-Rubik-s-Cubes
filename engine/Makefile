CXX ?= g++
CXXFLAGS ?= -std=c++17 -O3 -Wall -Wextra -Wpedantic -Iinclude

CORE_SRCS = src/cube.cpp src/solver.cpp

all: rcube_cli rcube_tests

rcube_cli: $(CORE_SRCS) src/main.cpp
	$(CXX) $(CXXFLAGS) $(CORE_SRCS) src/main.cpp -o rcube_cli

rcube_tests: $(CORE_SRCS) tests/test_rcube.cpp
	$(CXX) $(CXXFLAGS) $(CORE_SRCS) tests/test_rcube.cpp -o rcube_tests

test: rcube_tests
	./rcube_tests

clean:
	rm -f rcube_cli rcube_tests rcube_cli.exe rcube_tests.exe test_rcube_net.png
