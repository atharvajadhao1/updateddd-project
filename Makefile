CXX = g++
CXXFLAGS = -std=c++17 -O2 -Wall
TARGET = plagiarism_detector
SOURCES = main.cpp utils.cpp kmp.cpp rabin_karp.cpp lcs.cpp

$(TARGET): $(SOURCES)
	$(CXX) $(CXXFLAGS) -o $(TARGET) $(SOURCES)

clean:
	rm -f $(TARGET)

.PHONY: clean
