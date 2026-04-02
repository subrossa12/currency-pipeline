-- Витрина 1: последний курс каждой валюты
CREATE OR REPLACE VIEW vw_latest_rates AS
SELECT DISTINCT ON ("CharCode")
    "date",
    "CharCode",
    "Name",
    "rate"
FROM raw_currencies
ORDER BY "CharCode", "date" DESC;

-- Витрина 2: топ-10 самых дорогих валют к рублю
CREATE OR REPLACE VIEW vw_top10_expensive AS
SELECT
    "CharCode",
    "Name",
    ROUND(CAST("rate" AS NUMERIC), 2) AS rate_rub
FROM vw_latest_rates
ORDER BY "rate" DESC
LIMIT 10;

-- Витрина 3: динамика курса USD и EUR по датам
CREATE OR REPLACE VIEW vw_usd_eur_trend AS
SELECT
    "date",
    MAX(CASE WHEN "CharCode" = 'USD' THEN ROUND(CAST("rate" AS NUMERIC), 2) END) AS usd_rate,
    MAX(CASE WHEN "CharCode" = 'EUR' THEN ROUND(CAST("rate" AS NUMERIC), 2) END) AS eur_rate
FROM raw_currencies
GROUP BY "date"
ORDER BY "date";