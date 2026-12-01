import os

import mysql.connector


class DatabaseConfigurationError(Exception):
    """Raised when required database settings are missing or invalid."""


def get_connection():
    required_settings = ("DB_HOST", "DB_USER", "DB_NAME")
    missing_settings = [
        setting for setting in required_settings if not os.getenv(setting)
    ]
    if missing_settings:
        raise DatabaseConfigurationError(
            "Missing database settings: " + ", ".join(missing_settings)
        )

    try:
        port = int(os.getenv("DB_PORT", "3306"))
    except ValueError as error:
        raise DatabaseConfigurationError("DB_PORT must be an integer.") from error

    return mysql.connector.connect(
        host=os.environ["DB_HOST"],
        port=port,
        user=os.environ["DB_USER"],
        password=os.getenv("DB_PASSWORD", ""),
        database=os.environ["DB_NAME"],
        connection_timeout=5,
    )
