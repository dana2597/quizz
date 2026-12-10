import random
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

# ---- Sample table shown to the learner (every query below runs against it) ----
STUDENTS = [
    {"id": 1, "name": "Arun",  "age": 22, "city": "Chennai"},
    {"id": 2, "name": "Priya", "age": 24, "city": "Madurai"},
    {"id": 3, "name": "Ravi",  "age": 23, "city": "Chennai"},
    {"id": 4, "name": "Meena", "age": 19, "city": "Coimbatore"},
]


def rows(ids, cols=None):
    """Pick students by id (in the given order), optionally only some columns."""
    by_id = {s["id"]: s for s in STUDENTS}
    out = [by_id[i] for i in ids]
    return [{c: r[c] for c in cols} for r in out] if cols else out


def msg(text):
    return [{"message": text}]


SECTIONS = {
    "Reading Data": "Your first SELECT queries: pick columns, filter and search rows.",
    "Changing Data": "Add, edit and remove rows, and create your first table.",
    "Sorting & Counting": "Put results in order and answer questions with numbers.",
}

QUESTIONS = [
    # ---------------- Reading Data ----------------
    dict(id=1, section="Reading Data",
         question="Which command reads data from a table?",
         query="SELECT * FROM Students;",
         options=["INSERT", "SELECT", "UPDATE", "DELETE"], answer="SELECT",
         output=rows([1, 2, 3, 4]),
         explanation="SELECT reads data. The * means 'all columns'."),
    dict(id=2, section="Reading Data",
         question="What does this query return?",
         query="SELECT name FROM Students;",
         options=["Only the name column", "All columns", "Only the first row", "The number of rows"],
         answer="Only the name column",
         output=rows([1, 2, 3, 4], ["name"]),
         explanation="Writing column names after SELECT returns only those columns."),
    dict(id=3, section="Reading Data",
         question="Which clause keeps only the rows that match a condition?",
         query="SELECT * FROM Students WHERE age > 20;",
         options=["ORDER BY", "WHERE", "GROUP BY", "FROM"], answer="WHERE",
         output=rows([1, 2, 3]),
         explanation="WHERE filters rows. Meena (19) is left out because 19 is not greater than 20."),
    dict(id=4, section="Reading Data",
         question="Which keyword removes repeated values from the result?",
         query="SELECT DISTINCT city FROM Students;",
         options=["UNIQUE", "DISTINCT", "DIFFERENT", "REMOVE"], answer="DISTINCT",
         output=[{"city": "Chennai"}, {"city": "Madurai"}, {"city": "Coimbatore"}],
         explanation="Chennai appears twice in the table, but DISTINCT shows it once."),
    dict(id=5, section="Reading Data",
         question="Which keyword limits how many rows come back?",
         query="SELECT * FROM Students LIMIT 2;",
         options=["STOP", "CUT", "LIMIT", "SMALL"], answer="LIMIT",
         output=rows([1, 2]),
         explanation="LIMIT 2 returns at most 2 rows."),
    dict(id=6, section="Reading Data",
         question="Which operator searches for a text pattern?",
         query="SELECT * FROM Students WHERE name LIKE 'A%';",
         options=["MATCH", "FIND", "LIKE", "SEARCH"], answer="LIKE",
         output=rows([1]),
         explanation="LIKE 'A%' finds names that start with A. The % stands for any text."),
    # ---------------- Changing Data ----------------
    dict(id=7, section="Changing Data",
         question="Which command adds a new row to a table?",
         query="INSERT INTO Students (name, age, city) VALUES ('Divya', 21, 'Salem');",
         options=["ADD ROW", "INSERT", "CREATE", "APPEND"], answer="INSERT",
         output=msg("1 row inserted"),
         explanation="INSERT INTO adds a row. The values are matched to the columns in order."),
    dict(id=8, section="Changing Data",
         question="Which command changes data that is already in a table?",
         query="UPDATE Students SET age = 25 WHERE id = 1;",
         options=["MODIFY", "UPDATE", "CHANGE", "ALTER"], answer="UPDATE",
         output=msg("1 row updated"),
         explanation="UPDATE ... SET changes values. WHERE picks which row to change."),
    dict(id=9, section="Changing Data",
         question="What happens when you run this query?",
         query="UPDATE Students SET age = 30;",
         options=["Every row is updated", "Nothing happens", "Only the first row is updated", "SQL always shows an error"],
         answer="Every row is updated",
         output=msg("4 rows updated"),
         explanation="Without WHERE, the change applies to every row. Always add WHERE when you only mean one row."),
    dict(id=10, section="Changing Data",
         question="Which command removes rows from a table?",
         query="DELETE FROM Students WHERE id = 4;",
         options=["REMOVE", "CLEAR", "ERASE", "DELETE"], answer="DELETE",
         output=msg("1 row deleted"),
         explanation="DELETE FROM removes the rows that match WHERE (here, Meena)."),
    dict(id=11, section="Changing Data",
         question="Which command creates a new table?",
         query="CREATE TABLE Courses (id INT, title VARCHAR(50));",
         options=["MAKE TABLE", "CREATE TABLE", "NEW TABLE", "ADD TABLE"], answer="CREATE TABLE",
         output=msg("Table Courses created"),
         explanation="CREATE TABLE defines a table name and its columns with their data types."),
    # ---------------- Sorting & Counting ----------------
    dict(id=12, section="Sorting & Counting",
         question="Which clause sorts the results?",
         query="SELECT * FROM Students ORDER BY age ASC;",
         options=["SORT BY", "ORDER BY", "ARRANGE", "GROUP BY"], answer="ORDER BY",
         output=rows([4, 1, 3, 2]),
         explanation="ORDER BY sorts rows. ASC means smallest to largest (youngest first)."),
    dict(id=13, section="Sorting & Counting",
         question="What does DESC do?",
         query="SELECT * FROM Students ORDER BY age DESC;",
         options=["Sorts from highest to lowest", "Sorts from lowest to highest", "Describes the table", "Deletes the column"],
         answer="Sorts from highest to lowest",
         output=rows([2, 3, 1, 4]),
         explanation="DESC means descending, so the oldest student comes first."),
    dict(id=14, section="Sorting & Counting",
         question="Which function counts rows?",
         query="SELECT COUNT(*) AS total FROM Students;",
         options=["SUM()", "TOTAL()", "COUNT()", "NUMBER()"], answer="COUNT()",
         output=[{"total": 4}],
         explanation="COUNT(*) counts rows. AS gives the result column a friendly name."),
    dict(id=15, section="Sorting & Counting",
         question="Which function finds the average of a number column?",
         query="SELECT AVG(age) AS average_age FROM Students;",
         options=["MEAN()", "AVG()", "MID()", "AVERAGE()"], answer="AVG()",
         output=[{"average_age": 22}],
         explanation="AVG() adds the values and divides by how many there are: (22+24+23+19) / 4 = 22."),
    dict(id=16, section="Sorting & Counting",
         question="Which function returns the largest value?",
         query="SELECT MAX(age) AS oldest FROM Students;",
         options=["TOP()", "BIGGEST()", "HIGH()", "MAX()"], answer="MAX()",
         output=[{"oldest": 24}],
         explanation="MAX() returns the highest value in a column. MIN() returns the lowest."),
]
BY_ID = {q["id"]: q for q in QUESTIONS}


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/sample")
def sample():
    return jsonify(STUDENTS)


@app.route("/api/sections")
def sections():
    return jsonify([
        {"name": n, "description": d,
         "count": sum(q["section"] == n for q in QUESTIONS)}
        for n, d in SECTIONS.items()
    ])


@app.route("/api/questions")
def questions():
    """Questions WITHOUT answers, so learners can't peek in the browser."""
    section = request.args.get("section")
    items = [q for q in QUESTIONS if not section or q["section"] == section]
    return jsonify([
        {"id": q["id"], "section": q["section"], "question": q["question"],
         "query": q["query"], "options": random.sample(q["options"], len(q["options"]))}
        for q in items
    ])


@app.route("/api/check", methods=["POST"])
def check():
    data = request.get_json(silent=True) or {}
    q = BY_ID.get(data.get("id"))
    if q is None:
        return jsonify(error="Unknown question"), 404
    return jsonify(correct=data.get("answer") == q["answer"], answer=q["answer"],
                   output=q["output"], explanation=q["explanation"])


if __name__ == "__main__":
    app.run(debug=True)
