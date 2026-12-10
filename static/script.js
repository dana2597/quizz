
const $ = id => document.getElementById(id);
const BEST_KEY = "sqlAcademyBest";
const ALL = "All topics";

let sections = [], sample = [], questions = [];
let idx = 0, score = 0, streak = 0;
let current = ALL, busy = false;
let selected = null, answered = false;

// Stores each question's answer and result
let answerStates = [];

/* ---------- helpers ---------- */

async function api(url, options) {
    const res = await fetch(url, options);
    if (!res.ok) throw new Error("Server error (" + res.status + ")");
    return res.json();
}

function show(view) {
    ["dashboard", "quiz", "result"].forEach(v =>
        $(v).classList.toggle("hidden", v !== view)
    );

    $("hud").classList.toggle("hidden", view === "dashboard");
    window.scrollTo(0, 0);
}

function getBest() {
    try {
        return JSON.parse(localStorage.getItem(BEST_KEY)) || {};
    } catch {
        return {};
    }
}

function saveBest(name, value) {
    const best = getBest();

    if (value > (best[name] ?? -1)) {
        best[name] = value;

        try {
            localStorage.setItem(BEST_KEY, JSON.stringify(best));
        } catch {}
    }
}

function highlight(sql) {
    const safe = sql.replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    const kw = "SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|DISTINCT|LIMIT|LIKE|ORDER BY|ASC|DESC|AS|INT|VARCHAR";

    const re = new RegExp(
        "('[^']*')|\\b(" + kw + ")\\b|\\b(\\d+)\\b",
        "gi"
    );

    return safe.replace(re, (m, s, k, n) =>
        s ? `<span class="str">${s}</span>` :
        k ? `<span class="kw">${k}</span>` :
        `<span class="num">${n}</span>`
    );
}

function renderTable(rows, el) {
    el.innerHTML = "";

    if (!rows || !rows.length) return;

    if ("message" in rows[0]) {
        const p = document.createElement("div");
        p.className = "status";
        p.textContent = rows[0].message;
        el.appendChild(p);
        return;
    }

    // Display only the columns available in the result
    const preferredOrder = [ "id", "name" ,"age", "city",];

  const keys = [
    ...preferredOrder.filter(k => k in rows[0]),
    ...Object.keys(rows[0]).filter(k => !preferredOrder.includes(k))
  ];

    const table = document.createElement("table");
    const head = table.createTHead().insertRow();

    keys.forEach(k => {
        const th = document.createElement("th");
        th.textContent = k;
        head.appendChild(th);
    });

    const body = table.createTBody();

    rows.forEach(r => {
        const tr = body.insertRow();

        keys.forEach(k => {
            tr.insertCell().textContent = r[k] ?? "";
        });
    });

    el.appendChild(table);
}

/* ---------- dashboard ---------- */

async function initialize() {
    try {
        [sections, sample] = await Promise.all([
            api("/api/sections"),
            api("/api/sample")
        ]);
    } catch (e) {
        const box = $("loadError");
        box.textContent =
            "Could not load the quiz. Make sure app.py is running. (" +
            e.message + ")";
        box.classList.remove("hidden");
        return;
    }

    $("totalQuestions").textContent =
        sections.reduce((n, s) => n + s.count, 0);

    renderTable(sample, $("sampleTable"));
    renderTable(sample, $("sideTable"));

    renderTopics();
    typeDemo();
}

function renderTopics() {
    const best = getBest();

    $("topics").innerHTML = "";

    sections.forEach(s => {
        const b = document.createElement("button");
        b.className = "topic";

        const scoreValue = best[s.name];

        b.innerHTML = `
            <h3></h3>
            <p></p>
            <div class="meta">
                <span>${s.count} questions</span>
                <span class="best">
                    ${scoreValue === undefined
                        ? "Not tried yet"
                        : "Best: " + scoreValue + "/" + s.count}
                </span>
            </div>`;

        b.querySelector("h3").textContent = s.name;
        b.querySelector("p").textContent = s.description;
        b.onclick = () => startQuiz(s.name);

        $("topics").appendChild(b);
    });
}

function showDashboard() {
    renderTopics();
    show("dashboard");
}

async function typeDemo() {
    const sql = "SELECT name FROM Students WHERE age > 20;";
    const pre = $("typed");
    const out = $("demoOut");

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        pre.innerHTML = highlight(sql);
    } else {
        pre.classList.add("typing");

        for (let i = 1; i <= sql.length; i++) {
            pre.innerHTML = highlight(sql.slice(0, i));
            await new Promise(r => setTimeout(r, 45));
        }

        pre.classList.remove("typing");
    }

    renderTable(
        sample.filter(r => r.age > 20).map(r => ({ name: r.name })),
        out
    );
}

/* ---------- quiz ---------- */

async function startQuiz(section) {
    current = section || ALL;

    try {
        questions = await api(
            "/api/questions" +
            (section ? "?section=" + encodeURIComponent(section) : "")
        );
    } catch (e) {
        alert(e.message);
        return;
    }

    idx = 0;
    score = 0;
    streak = 0;

    // Create an empty answer record for every question
    answerStates = questions.map(() => ({
        selected: null,
        answered: false,
        correct: false,
        answer: null,
        output: [],
        explanation: ""
    }));

    $("score").textContent = 0;
    $("streak").textContent = 0;

    show("quiz");
    showQuestion();
}

function retry() {
    startQuiz(current === ALL ? null : current);
}

function updateNavigation() {
    $("prevBtn").classList.toggle("hidden", idx === 0);

    $("submitBtn").classList.toggle("hidden", answered);
    $("nextBtn").classList.toggle("hidden", !answered);

    $("nextBtn").textContent =
        idx + 1 < questions.length
            ? "Next question →"
            : "See my score";
}

function updateScore() {
    score = answerStates.filter(s => s.answered && s.correct).length;

    streak = 0;

    // Calculate the consecutive correct answers up to current question
    for (let i = idx; i >= 0; i--) {
        const state = answerStates[i];

        if (!state.answered || !state.correct) break;

        streak++;
    }

    $("score").textContent = score;
    $("streak").textContent = streak;
}

function showQuestion() {
    const q = questions[idx];
    const state = answerStates[idx];

    selected = state.selected;
    answered = state.answered;

    $("sectionName").textContent = q.section;

    $("progress").textContent =
        `Question ${idx + 1} of ${questions.length}`;

    $("barFill").style.width =
        ((idx + 1) / questions.length * 100) + "%";

    $("question").textContent = q.question;
    $("query").innerHTML = highlight(q.query);

    const box = $("options");
    box.innerHTML = "";

    q.options.forEach((opt, i) => {
        const b = document.createElement("button");

        b.className = "option";
        b.setAttribute("aria-pressed", "false");

        b.innerHTML = `<span class="key">${i + 1}</span><span></span>`;
        b.lastChild.textContent = opt;

        // Restore the previously selected answer
        if (selected === opt) {
            b.classList.add("selected");
            b.setAttribute("aria-pressed", "true");
        }

        if (answered) {
            b.disabled = true;

            if (opt === state.answer) {
                b.classList.add("correct");
            } else if (opt === selected) {
                b.classList.add("wrong");
            }
        } else {
            b.onclick = () => choose(opt, b);
        }

        box.appendChild(b);
    });

    if (answered) {
        const fb = $("feedback");

        fb.textContent = state.correct
            ? "Correct! Nice work."
            : "Not quite. The answer is " + state.answer + ".";

        fb.className =
            "feedback " + (state.correct ? "ok" : "bad");

        renderTable(state.output, $("output"));

        $("explanation").textContent = state.explanation;
        $("outputArea").classList.remove("hidden");

    } else {
        $("feedback").classList.add("hidden");
        $("outputArea").classList.add("hidden");
    }

    $("submitBtn").disabled = !selected;

    updateNavigation();
    updateScore();
}

function choose(opt, button) {
    if (answered) return;

    selected = opt;
    answerStates[idx].selected = opt;

    document.querySelectorAll(".option").forEach(o => {
        o.classList.remove("selected");
        o.setAttribute("aria-pressed", "false");
    });

    button.classList.add("selected");
    button.setAttribute("aria-pressed", "true");

    $("submitBtn").disabled = false;
}

async function checkAnswer() {
    if (answered || !selected || busy) return;

    busy = true;

    const q = questions[idx];
    let data;

    try {
        data = await api("/api/check", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                id: q.id,
                answer: selected
            })
        });
    } catch (e) {
        busy = false;
        alert(e.message);
        return;
    }

    busy = false;

    // Save the answer so going backwards does not lose it
    const state = answerStates[idx];

    state.selected = selected;
    state.answered = true;
    state.correct = data.correct;
    state.answer = data.answer;
    state.output = data.output;
    state.explanation = data.explanation;

    answered = true;

    updateScore();

    // Refresh the question display with correct/wrong feedback
    showQuestion();

    $("nextBtn").focus();
}

function previousQuestion() {
    if (idx > 0) {
        idx--;
        showQuestion();
    }
}

function nextQuestion() {
    if (!answered) return;

    if (idx + 1 < questions.length) {
        idx++;
        showQuestion();
    } else {
        showResult();
    }
}

/* ---------- result ---------- */

function showResult() {
    const total = questions.length;

    updateScore();
    saveBest(current, score);

    $("finalScore").textContent = score;
    $("finalTotal").textContent = total;

    const pct = total ? score / total : 0;

    $("finalMessage").textContent =
        pct === 1
            ? "Perfect! You're ready for the next level."
            : pct >= 0.7
            ? "Great job! A little more practice and you've got it."
            : pct >= 0.4
            ? "Good start. Review the answers below and try again."
            : "Everyone starts here. Read the answers below and try again.";

    const review = $("review");
    review.innerHTML = "";

    answerStates.forEach((state, i) => {
        if (!state.answered || state.correct) return;

        const q = questions[i];

        const d = document.createElement("div");
        d.className = "miss";

        const p = document.createElement("div");
        p.textContent = q.question + " → " + state.answer;

        const code = document.createElement("code");
        code.textContent = q.query;

        d.append(p, code);
        review.appendChild(d);
    });

    show("result");
}

/* ---------- keyboard controls ---------- */

document.addEventListener("keydown", e => {
    if ($("quiz").classList.contains("hidden")) return;

    if (e.key >= "1" && e.key <= "4" && !answered) {
        const b = document.querySelectorAll(".option")[Number(e.key) - 1];

        if (b) b.click();

    } else if (e.key === "Enter") {
        if (e.target.tagName === "BUTTON") return;

        if (!answered && selected) {
            e.preventDefault();
            checkAnswer();

        } else if (answered) {
            e.preventDefault();
            nextQuestion();
        }
    }
});

document.addEventListener("DOMContentLoaded", initialize);
