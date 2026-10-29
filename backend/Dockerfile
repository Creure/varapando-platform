FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app
COPY requirements.txt ./requirements.txt
RUN pip install --upgrade pip && pip install -r requirements.txt
COPY . .
COPY docker-entrypoint.sh /usr/local/bin/varapando-entrypoint
RUN chmod +x /usr/local/bin/varapando-entrypoint \
    && mkdir -p /app/media /app/staticfiles \
    && chown -R 10001:10001 /app

EXPOSE 8000
USER 10001:10001
ENTRYPOINT ["varapando-entrypoint"]
