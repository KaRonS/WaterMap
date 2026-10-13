import os

import psycopg
import requests

URL = "https://waterservices.usgs.gov/nwis/iv/"
PARAMS = {
    "format": "json",
    "stateCd": "pa",
    "parameterCd": "00060",  # streamflow, cubic feet per second
    "siteStatus": "active",
    "period": "P1D",
}

SCHEMA = """
CREATE TABLE IF NOT EXISTS gauges (
    site_code TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    geom geometry(Point, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS gauges_geom_idx ON gauges USING GIST (geom);

CREATE TABLE IF NOT EXISTS readings (
    site_code TEXT REFERENCES gauges (site_code),
    read_at TIMESTAMPTZ NOT NULL,
    flow_cfs DOUBLE PRECISION NOT NULL,
    PRIMARY KEY (site_code, read_at)
);
"""


def main():
    resp = requests.get(URL, params=PARAMS, timeout=60)
    resp.raise_for_status()
    series = resp.json()["value"]["timeSeries"]
    print(f"Fetched {len(series)} time series from USGS")

    with psycopg.connect(
        host="localhost",
        port=5432,
        dbname="water",
        user="water",
        password=os.environ["DB_PASSWORD"],
    ) as conn, conn.cursor() as cur:
        cur.execute(SCHEMA)
        for ts in series:
            src = ts["sourceInfo"]
            code = src["siteCode"][0]["value"]
            loc = src["geoLocation"]["geogLocation"]
            cur.execute(
                """
                    INSERT INTO gauges (site_code, name, geom)
                    VALUES (%s, %s, ST_SetSRID(ST_MakePoint(%s, %s), 4326))
                    ON CONFLICT (site_code) DO UPDATE
                    SET name = EXCLUDED.name, geom = EXCLUDED.geom
                    """,
                (code, src["siteName"], loc["longitude"], loc["latitude"]),
            )
            no_data = ts["variable"]["noDataValue"]
            for v in ts["values"][0]["value"]:
                try:
                    flow = float(v["value"])
                except ValueError:
                    continue  # skip non-numeric readings
                if flow == no_data:
                    continue
                cur.execute(
                    """
                        INSERT INTO readings (site_code, read_at, flow_cfs)
                        VALUES (%s, %s, %s)
                        ON CONFLICT DO NOTHING
                        """,
                    (code, v["dateTime"], flow),
                )
        cur.execute("SELECT count(*) FROM gauges")
        row = cur.fetchone()
        print("Gauges in database:", row[0] if row else 0)
        cur.execute("SELECT count(*) FROM readings")
        row = cur.fetchone()
        print("Readings in database:", row[0] if row else 0)


if __name__ == "__main__":
    main()
