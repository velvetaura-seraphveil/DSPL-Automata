# DSPL Automata Lab

**Automata-Driven Data Science Processing Language and Intelligent Dataset Preparation System**

A web-based data laboratory where users upload datasets and write instructions in **DSPL** (Data Science Processing Language) — a custom domain-specific language designed around **Formal Languages and Automata Theory**.

The system demonstrates how core automata concepts — **CFG, DFA, PDA, and FSM** — are used in practice to parse, validate, and execute data-processing programs.

---

## ✨ Features

| | |
|---|---|
| **Custom DSPL language** | Lexer + recursive-descent parser implementing a 39-rule Context-Free Grammar |
| **DFA missing-value recognizer** | Trie-based deterministic finite automaton recognizing `NULL`, `N/A`, `NaN`, `none`, `missing`, etc. |
| **PDA brace-stack trace** | Visible stack simulation showing nested `{ }` block balance |
| **Workflow FSM** | 10-state controller that gates TRANSFORM behind quality checks |
| **Live Automata Monitor** | Real-time FSM transitions, PDA stack, and interactive DFA probe |
| **Formal Core (admin-gated)** | 39-rule CFG table, parse tree, DFA diagram + animated probe, PDA step-through with Play/Prev/Next |
| **Learn DSPL** | Full documentation page — syntax, examples, grammar reference, error table |
| **Dataset operations** | Remove duplicates, handle missing values (MEAN/MEDIAN/MODE/DROP), normalize, encode, filter, select, create |
| **Visualization** | Histogram, bar, scatter, and correlation matrix |
| **Export** | Download processed data as CSV or XLSX |

---

## 🧠 Automata Behind the Project

```
User
  │
  ▼
Upload Dataset ──► DSPL Editor ──► Lexer ──► PDA Brace Check ──► CFG Parser
                                                                      │
                                                                      ▼
                    Export / Charts ◄── Pandas Engine ◄── Workflow FSM ◄── DFA Profiling
```

| Concept | Role in DSPL Automata Lab | Implementation |
|---|---|---|
| **DFA** | Recognizes missing-value patterns per cell | `app/automata.py` → `_build_missing_dfa()`, `classify_missing()` |
| **CFG** | Defines legal DSPL syntax via 39 productions | `app/language.py` → `Parser`, plus full grammar in report |
| **PDA** | Verifies balanced `{ }` block delimiters | `app/automata.py` → `run_pda_brace_trace()` |
| **FSM** | Controls dataset lifecycle and quality gates | `app/workflow.py` → `WorkflowFSM` |

---

## 📦 Technology Stack

| Layer | Technology |
|---|---|
| Backend | Python 3, FastAPI, Uvicorn |
| Data engine | Pandas, NumPy |
| Validation | Pydantic |
| Frontend | Vanilla HTML / CSS / JavaScript |
| Diagrams | Inline SVG |
| Testing | Pytest |

---

## 🚀 Run Locally

### Prerequisites
- Python 3.10+
- pip

### Steps

```bash
git clone https://github.com/<your-username>/DSPL_Automata_Lab.git
cd DSPL_Automata_Lab
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Run the server:

```bash
uvicorn app.main:app --reload
```

Open: **http://127.0.0.1:8000**

> Alternatively, run `./run.sh` on Linux/macOS or `run.bat` on Windows.

---

## 📝 Example DSPL Program

```dspl
DATASET employees;

CLEAN {
    REMOVE_DUPLICATES;
    HANDLE_MISSING age USING MEDIAN;
}

TRANSFORM {
    NORMALIZE salary USING MINMAX;
}

VISUALIZE {
    HISTOGRAM salary;
    BAR department;
}
```

### Supported Operations

- **CLEAN**: `REMOVE_DUPLICATES`, `HANDLE_MISSING <col> USING <MEAN | MEDIAN | MODE | DROP>`
- **TRANSFORM**: `NORMALIZE`, `ENCODE`, `FILTER`, `SELECT`, `CREATE`
- **VISUALIZE**: `HISTOGRAM`, `BAR`, `SCATTER`, `CORRELATION`

---

## 🧭 Application Views

| View | Purpose |
|---|---|
| **Home** | Landing page — intro, feature strip, CTA to the lab |
| **The Lab** | Upload → Editor → Live Automata Monitor → Results |
| **Formal Core** | Admin-gated deep-dive panel: 39-rule CFG table, parse tree, DFA diagram + animated probe, PDA step-through |
| **Learn DSPL** | Full language documentation with syntax, examples, and error reference |
| **Documentation** | Overview of CFG, DFA, PDA, FSM roles |

> **Formal Core access** is protected by an admin credential gate via `POST /api/admin/login`.

---

## 🧪 Run Tests

```bash
pytest tests/
```

The tests cover:
- DFA missing-value recognition
- Language compilation (lexer + parser)
- PDA brace balance

---

## 📁 Project Structure

```
DSPL_Automata_Lab/
├── app/
│   ├── automata.py      # DFA missing-value recognizer, PDA brace trace
│   ├── engine.py        # Dataset profiling + execution engine
│   ├── language.py      # DSPL lexer + recursive-descent CFG parser
│   ├── main.py          # FastAPI server + endpoints
│   └── workflow.py      # Workflow FSM
├── web/
│   ├── index.html       # SPA shell (Home / Lab / Learn / Docs)
│   ├── style.css        # Lab UI + automata monitor styles
│   └── app.js           # Router, monitor, Formal Core, DFA/PDA animation
├── tests/
│   └── test_automata.py
├── requirements.txt
├── README.md
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/upload` | Upload a dataset (CSV / XLSX / XLS / Parquet) |
| `POST` | `/api/run` | Compile and execute a DSPL program |
| `GET` | `/api/download/{session_id}` | Download processed dataset as CSV or XLSX |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/admin/login` | Admin gate for Formal Core |

---

## 📄 Academic Context

This project was developed for a **Theory of Automata** course to demonstrate how formal language theory maps directly onto real software:

- **Type-3 (Regular)** — DFA missing-value recognizer and lexer regex
- **Type-2 (Context-Free)** — 39-rule DSPL grammar and PDA brace trace
- **CFG derivations, parse trees, and ε-stopping rules** — documented in the accompanying report
- **FSM** — 10-state workflow controller for dataset lifecycle and quality gating

---

## 📄 License

Educational / academic use only.
