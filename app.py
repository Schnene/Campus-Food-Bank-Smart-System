import os
import re
from functools import wraps
from pathlib import Path, PurePosixPath
from urllib.parse import quote

import mysql.connector
from dotenv import load_dotenv
from flask import Flask, jsonify, redirect, request, send_from_directory, session
from mysql.connector import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from db import DatabaseConfigurationError, get_connection


BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "Campus Food Bank_and_Smart_Meal_Planning_System"

load_dotenv(BASE_DIR / ".env")

secret_key = os.getenv("FLASK_SECRET_KEY")
if not secret_key:
    raise RuntimeError("Set FLASK_SECRET_KEY in the environment or .env file.")

app = Flask(__name__)
app.config["SECRET_KEY"] = secret_key
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.getenv("SESSION_COOKIE_SECURE", "").lower()
    in ("1", "true", "yes"),
)

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
DOMAIN_PATTERN = re.compile(
    r"^(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z]{2,63}$",
    re.IGNORECASE,
)
MIN_PASSWORD_LENGTH = 6
MAX_PASSWORD_LENGTH = 128


def student_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if not session.get("user_id") or session.get("role") != "student":
            return jsonify(error="Please log in to continue."), 401
        return view(*args, **kwargs)

    return wrapped


def request_data():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def validate_email(email):
    return (
        isinstance(email, str)
        and len(email) <= 100
        and EMAIL_PATTERN.fullmatch(email) is not None
    )


def approved_university_domains():
    configured_domains = os.getenv("UNIVERSITY_EMAIL_DOMAINS", "")
    domains = tuple(
        domain.strip().lower()
        for domain in configured_domains.split(",")
        if domain.strip()
    )
    if not domains or any(not DOMAIN_PATTERN.fullmatch(domain) for domain in domains):
        raise ValueError("University email domains are not configured correctly.")
    return domains


def food_image_url(image_path):
    if not isinstance(image_path, str) or not image_path.strip():
        return None

    path = image_path.strip().replace("\\", "/")
    if path.startswith("/images/"):
        path = path[len("/images/"):]
    elif path.startswith("images/"):
        path = path[len("images/"):]
    elif path.startswith("/"):
        return None

    relative_path = PurePosixPath(path)
    parts = relative_path.parts
    if relative_path.is_absolute() or not parts or any(
        part in ("", ".", "..") or ":" in part for part in parts
    ):
        return None
    return "/images/" + quote(path, safe="/")


def get_student_default_list(cursor, connection, user_id):
    connection.start_transaction()
    cursor.execute(
        "SELECT user_id FROM users WHERE user_id = %s AND role = %s",
        (user_id, "student"),
    )
    if not cursor.fetchone():
        return None

    cursor.execute(
        """
        SELECT list_id
        FROM shopping_lists
        WHERE user_id = %s AND list_name = %s
        ORDER BY list_id
        LIMIT 1
        """,
        (user_id, "My Shopping List"),
    )
    shopping_list = cursor.fetchone()
    if not shopping_list:
        cursor.execute(
            "SELECT user_id FROM users WHERE user_id = %s AND role = %s FOR UPDATE",
            (user_id, "student"),
        )
        if not cursor.fetchone():
            return None

        cursor.execute(
            """
            SELECT list_id
            FROM shopping_lists
            WHERE user_id = %s AND list_name = %s
            ORDER BY list_id
            LIMIT 1
            FOR UPDATE
            """,
            (user_id, "My Shopping List"),
        )
        shopping_list = cursor.fetchone()
        if not shopping_list:
            cursor.execute(
                "INSERT INTO shopping_lists (user_id, list_name) VALUES (%s, %s)",
                (user_id, "My Shopping List"),
            )
            list_id = cursor.lastrowid
            connection.commit()
            connection.start_transaction()
        else:
            list_id = shopping_list["list_id"]
    else:
        list_id = shopping_list["list_id"]

    cursor.execute(
        """
        SELECT list_id
        FROM shopping_lists
        WHERE list_id = %s AND user_id = %s
        FOR UPDATE
        """,
        (list_id, user_id),
    )
    locked_list = cursor.fetchone()
    return locked_list["list_id"] if locked_list else None


def get_shopping_list_data(cursor, user_id, list_id):
    cursor.execute(
        """
        SELECT sli.food_id, fi.food_name, c.category_name, sli.quantity,
               fi.quantity AS available_quantity, fi.item_limit,
               COALESCE(
                   (
                       SELECT SUM(d.quantity)
                       FROM distributions AS d
                       WHERE d.student_id = %s
                         AND d.food_id = fi.food_id
                         AND d.distribution_date >= CURRENT_DATE
                         AND d.distribution_date < CURRENT_DATE + INTERVAL 1 DAY
                   ),
                   0
               ) AS distributed_today
        FROM shopping_list_items AS sli
        JOIN food_items AS fi ON fi.food_id = sli.food_id
        LEFT JOIN categories AS c ON c.category_id = fi.category_id
        WHERE sli.list_id = %s
        ORDER BY fi.food_name
        """,
        (user_id, list_id),
    )
    items = []
    for row in cursor.fetchall():
        daily_remaining = max(0, row["item_limit"] - row["distributed_today"])
        items.append(
            {
                "food_id": row["food_id"],
                "name": row["food_name"],
                "category": row["category_name"] or "Uncategorized",
                "quantity": row["quantity"],
                "available_quantity": row["available_quantity"],
                "item_limit": row["item_limit"],
                "distributed_today": row["distributed_today"],
                "max_quantity": min(row["available_quantity"], daily_remaining),
            }
        )
    return {
        "list_id": list_id,
        "list_name": "My Shopping List",
        "items": items,
        "item_count": len(items),
    }


def validate_shopping_quantity(cursor, user_id, food_id, quantity):
    cursor.execute(
        "SELECT quantity, item_limit FROM food_items WHERE food_id = %s FOR UPDATE",
        (food_id,),
    )
    food = cursor.fetchone()
    if not food:
        return "Food item not found.", 404
    if quantity > food["quantity"]:
        return "Requested quantity exceeds available inventory.", 409

    cursor.execute(
        """
        SELECT COALESCE(SUM(quantity), 0) AS distributed_today
        FROM distributions
        WHERE student_id = %s
          AND food_id = %s
          AND distribution_date >= CURRENT_DATE
          AND distribution_date < CURRENT_DATE + INTERVAL 1 DAY
        """,
        (user_id, food_id),
    )
    distributed_today = cursor.fetchone()["distributed_today"]
    if distributed_today + quantity > food["item_limit"]:
        return "Requested quantity exceeds your remaining daily limit.", 409
    return None


def valid_positive_integer(value):
    return isinstance(value, int) and not isinstance(value, bool) and value > 0


@app.get("/")
def home():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.get("/student.html")
def student_dashboard():
    if not session.get("user_id") or session.get("role") != "student":
        return redirect("/")
    return send_from_directory(FRONTEND_DIR, "student.html")


@app.post("/api/auth/register")
def register():
    data = request_data()
    username = data.get("username")
    student_id = data.get("student_id")
    email = data.get("email")
    password = data.get("password")
    confirm_password = data.get("confirm_password")

    if not isinstance(username, str) or not username.strip():
        return jsonify(error="Username is required."), 400
    username = username.strip()
    if len(username) > 50:
        return jsonify(error="Username must be 50 characters or fewer."), 400
    if not isinstance(student_id, str) or not student_id.strip():
        return jsonify(error="Student ID is required."), 400
    student_id = student_id.strip()
    if len(student_id) > 30:
        return jsonify(error="Student ID must be 30 characters or fewer."), 400
    if not email:
        return jsonify(error="University email is required."), 400
    email = email.strip().lower() if isinstance(email, str) else email
    if not validate_email(email):
        return jsonify(error="Enter a valid university email address."), 400
    try:
        approved_domains = approved_university_domains()
    except ValueError:
        app.logger.error("Student registration is unavailable: university email domains are not configured.")
        return jsonify(
            error="University email registration is not configured. Contact the administrator."
        ), 503
    if email.rsplit("@", 1)[1] not in approved_domains:
        return jsonify(
            error="Use an approved university email address."
        ), 400
    if not isinstance(password, str) or not password:
        return jsonify(error="Password is required."), 400
    if len(password) < MIN_PASSWORD_LENGTH:
        return jsonify(error="Password must be at least 6 characters."), 400
    if len(password) > MAX_PASSWORD_LENGTH:
        return jsonify(error="Password must be 128 characters or fewer."), 400
    if not isinstance(confirm_password, str) or not confirm_password:
        return jsonify(error="Confirm password is required."), 400
    if password != confirm_password:
        return jsonify(error="Passwords do not match."), 400

    connection = None
    cursor = None
    try:
        connection = get_connection()
        cursor = connection.cursor()
        cursor.execute(
            "SELECT user_id FROM users WHERE username = %s LIMIT 1",
            (username,),
        )
        if cursor.fetchone():
            return jsonify(error="That username is already in use."), 409
        cursor.execute(
            "SELECT user_id FROM users WHERE student_id = %s LIMIT 1",
            (student_id,),
        )
        if cursor.fetchone():
            return jsonify(error="That student ID is already registered."), 409
        cursor.execute(
            "SELECT user_id FROM users WHERE email = %s LIMIT 1",
            (email,),
        )
        if cursor.fetchone():
            return jsonify(error="That email address is already registered."), 409

        password_hash = generate_password_hash(password)
        cursor.execute(
            """
            INSERT INTO users
                (username, student_id, email, password_hash, email_verified, role)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (username, student_id, email, password_hash, 0, "student"),
        )
        connection.commit()
        return jsonify(
            message="Account created. Email verification is not enabled yet."
        ), 201
    except IntegrityError:
        if connection is not None:
            connection.rollback()
        return jsonify(
            error="That username, student ID, or email address is already in use."
        ), 409
    except (mysql.connector.Error, DatabaseConfigurationError):
        app.logger.warning("Student registration failed due to a database error.")
        return jsonify(error="Registration is temporarily unavailable."), 503
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


@app.post("/api/auth/login")
def login():
    data = request_data()
    username = data.get("username")
    password = data.get("password")

    if not isinstance(username, str) or not username.strip():
        return jsonify(error="Username is required."), 400
    username = username.strip()
    if not isinstance(password, str) or not password:
        return jsonify(error="Password is required."), 400
    if len(password) > MAX_PASSWORD_LENGTH:
        return jsonify(error="Invalid email or password."), 401

    connection = None
    cursor = None
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            "SELECT user_id, password_hash, role FROM users WHERE username = %s",
            (username,),
        )
        user = cursor.fetchone()
        if (
            not user
            or user["role"] != "student"
            or not check_password_hash(user["password_hash"], password)
        ):
            return jsonify(error="Invalid email or password."), 401

        session.clear()
        session["user_id"] = user["user_id"]
        session["role"] = "student"
        return jsonify(message="Login successful."), 200
    except (mysql.connector.Error, DatabaseConfigurationError):
        app.logger.warning("Student login failed due to a database error.")
        return jsonify(error="Login is temporarily unavailable."), 503
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


@app.post("/api/auth/logout")
def logout():
    session.clear()
    return jsonify(message="Logged out successfully."), 200


@app.get("/api/auth/me")
@student_required
def current_student():
    connection = None
    cursor = None
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT user_id, username, email, role
            FROM users
            WHERE user_id = %s AND role = %s
            """,
            (session["user_id"], "student"),
        )
        user = cursor.fetchone()
        if not user:
            session.clear()
            return jsonify(error="Please log in to continue."), 401
        return jsonify(
            user_id=user["user_id"],
            username=user["username"],
            email=user["email"],
        ), 200
    except (mysql.connector.Error, DatabaseConfigurationError):
        app.logger.warning("Student session check failed due to a database error.")
        return jsonify(error="Unable to verify your session right now."), 503
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


@app.get("/api/food-items")
@student_required
def food_items():
    connection = None
    cursor = None
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            """
            SELECT fi.food_id, fi.food_name, fi.description, fi.quantity,
                   fi.item_limit, fi.image_path, c.category_name,
                   COALESCE(
                       (
                           SELECT SUM(d.quantity)
                           FROM distributions AS d
                           WHERE d.student_id = %s
                             AND d.food_id = fi.food_id
                             AND d.distribution_date >= CURRENT_DATE
                             AND d.distribution_date < CURRENT_DATE + INTERVAL 1 DAY
                       ),
                       0
                   ) AS distributed_today
            FROM food_items AS fi
            LEFT JOIN categories AS c ON c.category_id = fi.category_id
            ORDER BY fi.food_name
            """,
            (session["user_id"],),
        )
        rows = cursor.fetchall()
        items = [
            {
                "id": row["food_id"],
                "name": row["food_name"],
                "description": row["description"] or "",
                "category": row["category_name"] or "Uncategorized",
                "quantity": row["quantity"],
                "item_limit": row["item_limit"],
                "distributed_today": row["distributed_today"],
                "image_url": food_image_url(row["image_path"]),
            }
            for row in rows
        ]
        categories = sorted({item["category"] for item in items}, key=str.casefold)
        return jsonify(items=items, categories=categories), 200
    except (mysql.connector.Error, DatabaseConfigurationError):
        app.logger.warning("Food inventory request failed due to a database error.")
        return jsonify(error="Unable to load food inventory right now."), 503
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


@app.get("/api/shopping-list")
@student_required
def get_shopping_list():
    connection = None
    cursor = None
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)
        list_id = get_student_default_list(
            cursor, connection, session["user_id"]
        )
        if list_id is None:
            connection.rollback()
            session.clear()
            return jsonify(error="Please log in to continue."), 401
        shopping_list = get_shopping_list_data(
            cursor, session["user_id"], list_id
        )
        connection.commit()
        return jsonify(shopping_list), 200
    except (mysql.connector.Error, DatabaseConfigurationError):
        if connection is not None:
            connection.rollback()
        app.logger.warning("Shopping list could not be loaded.")
        return jsonify(error="Unable to load your shopping list right now."), 503
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


@app.post("/api/shopping-list/items")
@student_required
def add_shopping_list_item():
    data = request_data()
    food_id = data.get("food_id")
    quantity = data.get("quantity")
    if not valid_positive_integer(food_id):
        return jsonify(error="Food ID must be a positive integer."), 400
    if not valid_positive_integer(quantity):
        return jsonify(error="Quantity must be a positive whole number."), 400

    connection = None
    cursor = None
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)
        list_id = get_student_default_list(
            cursor, connection, session["user_id"]
        )
        if list_id is None:
            connection.rollback()
            session.clear()
            return jsonify(error="Please log in to continue."), 401

        cursor.execute(
            """
            SELECT quantity
            FROM shopping_list_items
            WHERE list_id = %s AND food_id = %s
            FOR UPDATE
            """,
            (list_id, food_id),
        )
        existing_item = cursor.fetchone()
        requested_total = quantity + (
            existing_item["quantity"] if existing_item else 0
        )
        validation_error = validate_shopping_quantity(
            cursor, session["user_id"], food_id, requested_total
        )
        if validation_error:
            connection.rollback()
            return jsonify(error=validation_error[0]), validation_error[1]

        if existing_item:
            cursor.execute(
                """
                UPDATE shopping_list_items
                SET quantity = %s
                WHERE list_id = %s AND food_id = %s
                """,
                (requested_total, list_id, food_id),
            )
            status_code = 200
        else:
            cursor.execute(
                """
                INSERT INTO shopping_list_items (list_id, food_id, quantity)
                VALUES (%s, %s, %s)
                """,
                (list_id, food_id, quantity),
            )
            status_code = 201
        connection.commit()
        return jsonify(message="Item added to your shopping list."), status_code
    except IntegrityError:
        if connection is not None:
            connection.rollback()
        return jsonify(
            error="This item conflicts with your current list or its limits."
        ), 409
    except mysql.connector.Error as error:
        if connection is not None:
            connection.rollback()
        app.logger.warning("Shopping list item could not be added.")
        if error.sqlstate == "45000":
            return jsonify(
                error="Inventory or daily limits changed. Refresh and try again."
            ), 409
        return jsonify(error="Unable to update your shopping list right now."), 503
    except DatabaseConfigurationError:
        if connection is not None:
            connection.rollback()
        app.logger.warning("Shopping list item could not be added.")
        return jsonify(error="Unable to update your shopping list right now."), 503
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


@app.put("/api/shopping-list/items/<int:food_id>")
@student_required
def update_shopping_list_item(food_id):
    quantity = request_data().get("quantity")
    if not valid_positive_integer(quantity):
        return jsonify(error="Quantity must be a positive whole number."), 400

    connection = None
    cursor = None
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)
        list_id = get_student_default_list(
            cursor, connection, session["user_id"]
        )
        if list_id is None:
            connection.rollback()
            session.clear()
            return jsonify(error="Please log in to continue."), 401
        cursor.execute(
            """
            SELECT list_item_id
            FROM shopping_list_items
            WHERE list_id = %s AND food_id = %s
            FOR UPDATE
            """,
            (list_id, food_id),
        )
        if not cursor.fetchone():
            connection.rollback()
            return jsonify(error="That food item is not in your list."), 404

        validation_error = validate_shopping_quantity(
            cursor, session["user_id"], food_id, quantity
        )
        if validation_error:
            connection.rollback()
            return jsonify(error=validation_error[0]), validation_error[1]
        cursor.execute(
            """
            UPDATE shopping_list_items
            SET quantity = %s
            WHERE list_id = %s AND food_id = %s
            """,
            (quantity, list_id, food_id),
        )
        connection.commit()
        return jsonify(message="Shopping list quantity updated."), 200
    except IntegrityError:
        if connection is not None:
            connection.rollback()
        return jsonify(error="The requested quantity conflicts with current limits."), 409
    except mysql.connector.Error as error:
        if connection is not None:
            connection.rollback()
        app.logger.warning("Shopping list item could not be updated.")
        if error.sqlstate == "45000":
            return jsonify(
                error="Inventory or daily limits changed. Refresh and try again."
            ), 409
        return jsonify(error="Unable to update your shopping list right now."), 503
    except DatabaseConfigurationError:
        if connection is not None:
            connection.rollback()
        app.logger.warning("Shopping list item could not be updated.")
        return jsonify(error="Unable to update your shopping list right now."), 503
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


@app.delete("/api/shopping-list/items/<int:food_id>")
@student_required
def remove_shopping_list_item(food_id):
    connection = None
    cursor = None
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)
        list_id = get_student_default_list(
            cursor, connection, session["user_id"]
        )
        if list_id is None:
            connection.rollback()
            session.clear()
            return jsonify(error="Please log in to continue."), 401
        cursor.execute(
            """
            DELETE FROM shopping_list_items
            WHERE list_id = %s AND food_id = %s
            """,
            (list_id, food_id),
        )
        if cursor.rowcount == 0:
            connection.rollback()
            return jsonify(error="That food item is not in your list."), 404
        connection.commit()
        return jsonify(message="Item removed from your shopping list."), 200
    except (mysql.connector.Error, DatabaseConfigurationError):
        if connection is not None:
            connection.rollback()
        app.logger.warning("Shopping list item could not be removed.")
        return jsonify(error="Unable to update your shopping list right now."), 503
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


@app.delete("/api/shopping-list/items")
@student_required
def clear_shopping_list():
    connection = None
    cursor = None
    try:
        connection = get_connection()
        cursor = connection.cursor(dictionary=True)
        list_id = get_student_default_list(
            cursor, connection, session["user_id"]
        )
        if list_id is None:
            connection.rollback()
            session.clear()
            return jsonify(error="Please log in to continue."), 401
        cursor.execute(
            "DELETE FROM shopping_list_items WHERE list_id = %s",
            (list_id,),
        )
        connection.commit()
        return jsonify(message="Shopping list cleared."), 200
    except (mysql.connector.Error, DatabaseConfigurationError):
        if connection is not None:
            connection.rollback()
        app.logger.warning("Shopping list could not be cleared.")
        return jsonify(error="Unable to update your shopping list right now."), 503
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


@app.get("/images/<path:filename>")
@student_required
def food_image(filename):
    return send_from_directory(FRONTEND_DIR / "images", filename)


@app.get("/api/health/db")
def database_health():
    connection = None
    cursor = None

    try:
        connection = get_connection()
        cursor = connection.cursor()
        cursor.execute("SELECT 1")
        cursor.fetchone()
        return jsonify(status="ok", message="Database connection successful."), 200
    except (mysql.connector.Error, DatabaseConfigurationError):
        app.logger.warning("Database connection check failed.")
        return jsonify(
            status="error",
            message="Database connection unavailable. Check the server configuration.",
        ), 503
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None:
            connection.close()


@app.get("/<path:filename>")
def frontend_file(filename):
    if filename == "student.html":
        return student_dashboard()
    return send_from_directory(FRONTEND_DIR, filename)


if __name__ == "__main__":
    app.run()
