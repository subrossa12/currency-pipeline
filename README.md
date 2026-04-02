

&nbsp;Currency Pipeline 



ETL-пайплайн для сбора и визуализации курсов валют ЦБ РФ.



&nbsp;Стек

\- Python — сбор данных с API ЦБ РФ, парсинг XML

\- PostgreSQL — хранение сырых данных и витрин

\- Apache Airflow — оркестрация, запуск каждый день в 9:00

\- Metabase — визуализация и дашборд

\- Docker Compose — вся инфраструктура в одной команде



&nbsp;Архитектура

API ЦБ РФ → Python (requests + pandas) → PostgreSQL (raw\_currencies)

↓

SQL витрины (views)

↓

Metabase Dashboard



text



&nbsp;Витрины данных

\- `vw\_latest\_rates` — актуальный курс каждой валюты

\- `vw\_top10\_expensive` — топ-10 самых дорогих валют к рублю

\- `vw\_usd\_eur\_trend` — динамика USD и EUR по датам



&nbsp;Запуск



```bash

&nbsp;1. Клонировать репозиторий

git clone https://github.com/YOUR\_USERNAME/currency-pipeline.git

cd currency-pipeline



&nbsp;2. Создать .env файл

echo "AIRFLOW\_UID=50000" > .env



&nbsp;3. Инициализировать Airflow

docker compose up airflow-init



&nbsp;4. Запустить всё

docker compose up -d



&nbsp;5. Открыть интерфейсы

&nbsp;Airflow:  http://localhost:8080  (airflow/airflow)

&nbsp;Metabase: http://localhost:3000

```



&nbsp;DAG

`currency\_pipeline` — запускается ежедневно в 09:00.

Забирает курсы валют с \[cbr.ru](https://cbr.ru), сохраняет в PostgreSQL.

