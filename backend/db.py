import os
import pymysql
from google.cloud.sql.connector import Connector
from config import get_secret, IS_CLOUD

use_connector = (
    IS_CLOUD
    or os.getenv("USE_CLOUD_SQL_CONNECTOR") == "1"
)

connector = (
    Connector(refresh_strategy="lazy")
    if use_connector else None
)


def get_connection():
    password = get_secret(
        "DB_PASSWORD",
        "managementapp-db-password"
    )

    if use_connector:
        return connector.connect(
            os.environ["INSTANCE_CONNECTION_NAME"],
            "pymysql",
            user=os.environ["DB_USER"],
            password=password,
            db=os.environ["DB_NAME"],
            ip_type="public",
            cursorclass=pymysql.cursors.DictCursor
        )

    return pymysql.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "3306")),
        user=os.environ["DB_USER"],
        password=password,
        database=os.environ["DB_NAME"],
        cursorclass=pymysql.cursors.DictCursor
    )