from airflow import DAG
from airflow.operators.python import PythonOperator
from datetime import datetime, timedelta
import requests
import pandas as pd
from datetime import date
import xml.etree.ElementTree as ET
from sqlalchemy import create_engine

def fetch_and_save():
    url = "https://www.cbr.ru/scripts/XML_daily.asp"
    response = requests.get(url)
    response.encoding = "windows-1251"

    root = ET.fromstring(response.content)
    records = []
    for valute in root.findall("Valute"):
        records.append({
            "CharCode": valute.findtext("CharCode"),
            "Name":     valute.findtext("Name"),
            "Nominal":  int(valute.findtext("Nominal")),
            "Value":    float(valute.findtext("Value").replace(",", ".")),
        })

    df = pd.DataFrame(records)
    df["rate"] = df["Value"] / df["Nominal"]
    df["date"] = date.today()

    engine = create_engine(
        "postgresql+psycopg2://airflow:airflow@postgres:5432/airflow"
    )
    df.to_sql(
        name="raw_currencies",
        con=engine,
        if_exists="append",
        index=False
    )
    print(f"Сохранено {len(df)} записей")

default_args = {
    "owner": "airflow",
    "retries": 1,
    "retry_delay": timedelta(minutes=5),
}

with DAG(
    dag_id="currency_pipeline",
    default_args=default_args,
    start_date=datetime(2026, 4, 1),
    schedule="0 9 * * *",
    catchup=False,
) as dag:

    fetch_task = PythonOperator(
        task_id="fetch_and_save_currencies",
        python_callable=fetch_and_save,
    )