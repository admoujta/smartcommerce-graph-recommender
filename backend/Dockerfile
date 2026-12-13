FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && groupadd --system smartcommerce \
    && useradd --system --gid smartcommerce smartcommerce

COPY backend backend
COPY database database
COPY datasets datasets
COPY scripts scripts

USER smartcommerce
EXPOSE 8000
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
