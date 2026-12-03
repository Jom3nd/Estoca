# ───────── Etapa 1: build ─────────
FROM python:3.12-slim AS build

WORKDIR /app

# Instala dependências do sistema necessárias
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copia requirements e instala pacotes Python
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copia o código fonte
COPY app ./app

# ───────── Etapa 2: runtime ─────────
FROM python:3.12-slim

WORKDIR /app

# Cria usuário não-root para segurança
RUN groupadd -r appuser && useradd -r -g appuser -m appuser

# Copia apenas o necessário da etapa de build
COPY --from=build /app/app ./app
COPY --from=build /usr/local/lib/python3.12/site-packages /usr/local/lib/python3.12/site-packages
COPY seed.py ./seed.py

# Define usuário não-root
USER appuser

# Expõe a porta da aplicação
EXPOSE 8000

# Comando de início
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]