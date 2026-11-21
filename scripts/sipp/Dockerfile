# sipp (sip-tester do Debian, multi-arch) com os cenários do Hermes. Só para teste, nunca vai para produção.
FROM debian:trixie-slim
RUN apt-get update && apt-get install -y --no-install-recommends sip-tester && rm -rf /var/lib/apt/lists/*
WORKDIR /sipp
COPY *.xml /sipp/
ENTRYPOINT ["sipp"]
