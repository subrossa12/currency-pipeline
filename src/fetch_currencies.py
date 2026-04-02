import requests
import pandas as pd
from datetime import date
import xml.etree.ElementTree as ET
from sqlalchemy import create_engine

def fetch_currencies():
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

    return df

def save_to_postgres(df):
    engine = create_engine(
          "postgresql+psycopg2://airflow:airflow@localhost:5432/airflow"
    )
    df.to_sql(
        name="raw_currencies",
        con=engine,
        if_exists="append",
        index=False
    )
    print(f"Сохранено {len(df)} записей в таблицу raw_currencies")

if __name__ == "__main__":
    df = fetch_currencies()
    save_to_postgres(df)