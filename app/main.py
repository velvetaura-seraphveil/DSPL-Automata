from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from pathlib import Path
import pandas as pd, uuid, json, shutil
from .language import compile_program, LanguageError
from .automata import classify_missing, run_pda_brace_trace
from .engine import profile_frame, execute_program

BASE = Path(__file__).resolve().parent.parent
UPLOAD = BASE / 'workspace' / 'uploads'
OUT = BASE / 'workspace' / 'processed'
UPLOAD.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)

app = FastAPI(title='DSPL Automata Lab', version='1.0.0')
app.mount('/static', StaticFiles(directory=BASE / 'web'), name='static')

SESSIONS = {}


@app.get('/')
def home():
    return FileResponse(BASE / 'web' / 'index.html')


@app.post('/api/upload')
async def upload_dataset(file: UploadFile = File(...)):
    name = Path(file.filename or 'dataset').name
    ext = Path(name).suffix.lower()
    if ext not in {'.csv', '.xlsx', '.xls', '.parquet'}:
        raise HTTPException(400, 'Supported formats: CSV, XLSX, XLS, Parquet.')
    sid = uuid.uuid4().hex
    path = UPLOAD / f'{sid}{ext}'
    data = await file.read()
    if len(data) > 30 * 1024 * 1024:
        raise HTTPException(413, 'File exceeds the 30 MB demo limit.')
    path.write_bytes(data)
    try:
        if ext == '.csv':
            df = pd.read_csv(path, keep_default_na=True)
        elif ext in {'.xlsx', '.xls'}:
            df = pd.read_excel(path)
        else:
            df = pd.read_parquet(path)
    except Exception as e:
        path.unlink(missing_ok=True)
        raise HTTPException(400, f'Could not read dataset: {e}')
    SESSIONS[sid] = {
        'path': path,
        'name': name,
        'df': df.copy(),
        'original': df.copy(),
        'history': [],
    }
    return {
        'session_id': sid,
        'filename': name,
        'profile': profile_frame(df),
    }


class RunRequest(BaseModel):
    session_id: str
    program: str


@app.post('/api/run')
def run_program(req: RunRequest):
    s = SESSIONS.get(req.session_id)
    if not s:
        raise HTTPException(404, 'Dataset session not found. Upload the file again.')
    try:
        ast, tokens, parse_trace = compile_program(req.program)
    except LanguageError as e:
        raise HTTPException(422, str(e))
    # The PDA trace is a visible stack-based simulation of nested block delimiters.
    pda = run_pda_brace_trace(tokens)
    try:
        result = execute_program(s['df'].copy(), ast)
    except Exception as e:
        raise HTTPException(422, f'Execution stopped safely: {e}')
    s['df'] = result['df']
    s['history'].append(result['summary'])
    out = {
        'tokens': [
            {'type': t.kind, 'value': t.value, 'line': t.line, 'column': t.col}
            for t in tokens
        ],
        'parse_trace': parse_trace,
        'pda_trace': pda,
        'ast': ast,
        'events': result['events'],
        'profile': profile_frame(s['df']),
        'summary': result['summary'],
        'preview': s['df'].head(12).fillna('').astype(str).to_dict(orient='records'),
        'columns': list(map(str, s['df'].columns)),
        'visualization': result['visualization'],
        'chart_data': result['chart_data'],
        'workflow_trace': result['workflow_trace'],
    }
    return out


@app.get('/api/download/{session_id}')
def download(session_id: str, format: str = 'csv'):
    s = SESSIONS.get(session_id)
    if not s:
        raise HTTPException(404, 'Dataset session not found.')
    if format not in {'csv', 'xlsx'}:
        raise HTTPException(400, 'Choose csv or xlsx.')
    path = OUT / f'{session_id}_processed.{format}'
    if format == 'csv':
        s['df'].to_csv(path, index=False)
        media = 'text/csv'
    else:
        s['df'].to_excel(path, index=False)
        media = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    return FileResponse(path, filename=f'processed_dataset.{format}', media_type=media)


@app.get('/api/health')
def health():
    return {'status': 'ok', 'service': 'DSPL Automata Lab'}


# ─── Admin gate for the Formal Core panel ───
class AdminLogin(BaseModel):
    username: str
    password: str


@app.post('/api/admin/login')
def admin_login(req: AdminLogin):
    if req.username == 'admin' and req.password == 'whoisadmin':
        return {'ok': True, 'token': 'demo-admin-token'}
    raise HTTPException(401, 'Invalid credentials.')
