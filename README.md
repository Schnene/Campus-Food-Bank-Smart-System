#Campus-Food-Bank-and-Smart-Meal-Planning-System-
Campus Food Bank and Smart Meal Planning System 

## Database Design and Setup

### Database overview

The application uses a MySQL database named `campus_food_bank`. The database stores student accounts, food inventory, shopping lists, donations, and distributions.

### Tables

- **`users`** — student account details, including username, student ID, email, password hash, role, and email verification status.
- **`categories`** — food category names.
- **`food_items`** — inventory details, such as category, description, available quantity, student item limit, expiration date, and image path.
- **`shopping_lists`** — lists owned by users.
- **`shopping_list_items`** — food items and quantities in each shopping list.
- **`donations`** — donation records, including the food item, quantity, donor name, and volunteer.
- **`distributions`** — records of food given to a student, including the quantity, date, and volunteer.

### Relationships

- One category can contain many food items.
- One user can own many shopping lists; each list belongs to one user.
- One shopping list can contain many shopping-list items. Each shopping-list item refers to one food item.
- Food items can be referenced by many shopping-list items, donations, and distributions.
- Donations refer to a food item and a volunteer account in `users`.
- Distributions refer to a food item and to student and volunteer accounts in `users`.

### Triggers

The schema defines five triggers:

- **`before_distribution_insert`** — checks that the student and volunteer roles are valid and prevents a distribution from exceeding the student's daily limit for that food.
- **`after_distribution_insert`** — decreases available inventory after a distribution and rejects a distribution if there is not enough stock.
- **`after_donation_insert`** — increases available inventory after a donation.
- **`before_shopping_list_insert`** — checks a shopping-list quantity against the item's limit and current stock.
- **`before_shopping_list_update`** — applies the same checks when a shopping-list quantity changes.

The backend also includes distributions already received that day when checking a student's remaining limit. Adding food to a shopping list does not decrease inventory; inventory changes when food is distributed.

### Constraints and student food limits

- Email addresses, usernames, and student IDs are unique in `users`. Student IDs are stored as strings to preserve leading zeros.
- Foreign keys link related users, categories, food items, lists, donations, and distributions.
- Food inventory cannot be negative, item limits must be positive, and donation, distribution, and shopping-list quantities must be positive.
- A shopping list cannot contain the same food item more than once.
- The database triggers and backend validate inventory and student food limits. The backend also considers the student's distributions from the current day.

### MySQL version

Use MySQL **8.0.16 or later**. The SQL files were generated from MySQL 8.0.46 and use the `utf8mb4_0900_ai_ci` collation and enforced `CHECK` constraints.

### Import the SQL files

**Warning:** Import these files into a fresh, empty database. The schema file contains `DROP TABLE IF EXISTS` statements and can remove existing tables and their data.

From the repository folder, use the MySQL command-line client in Windows Command Prompt. Replace `MYSQL_USER` with your MySQL account name; MySQL prompts for the password, so do not put it in the command:

1. Import the schema first:

   ```text
   mysql -u MYSQL_USER -p < Database\campus_food_bank_schema.sql
   ```

2. Import the starter categories and food items:

   ```text
   mysql -u MYSQL_USER -p < Database\campus_food_bank_data.sql
   ```

Both files select the `campus_food_bank` database. The account used for importing needs permission to create the database, tables, and triggers. Import the data file only once.

### Configure the local environment

From the repository folder, create a local `.env` file from the example and edit it with your own settings:

```powershell
Copy-Item .env.example .env
notepad .env
```

Set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` to connect to MySQL. Set `FLASK_SECRET_KEY` to a long, random secret. Set `UNIVERSITY_EMAIL_DOMAINS` to the approved university email domains, separated by commas. For local HTTP development, keep `SESSION_COOKIE_SECURE=false`; use `true` when the site is served over HTTPS.

Keep `.env` private. It is excluded by `.gitignore`; do not commit it or share its contents. The database account used by the running application should have only the permissions the application needs.

### Install dependencies and run the system

In PowerShell, from the repository folder:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python app.py
```

Open `http://127.0.0.1:5000` in a browser. Flask serves the existing frontend and its API. The database connection check is available at `http://127.0.0.1:5000/api/health/db`.
