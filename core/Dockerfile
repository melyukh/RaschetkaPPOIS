FROM fedora:40

RUN dnf install -y \
        gcc-c++ cmake make \
        libpqxx-devel libpq-devel \
        json-devel cpp-httplib-devel \
        pkgconf-pkg-config \
        curl \
    && dnf clean all

WORKDIR /app
COPY . .

RUN cmake -S core -B build -DCMAKE_BUILD_TYPE=Dev \
    && cmake --build build --parallel

CMD ["./build/server"]