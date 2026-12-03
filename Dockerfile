FROM node:22-bookworm

RUN apt-get update \
    && apt-get install -y --no-install-recommends git \
    && npm install -g @anthropic-ai/claude-code \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /workspace

CMD ["claude"]
