from app.automata import classify_missing, run_pda_brace_trace
from app.language import compile_program

def test_missing_dfa():
    assert classify_missing('N/A')[0]
    assert classify_missing('  ')[0]
    assert not classify_missing('N/A value')[0]
    assert not classify_missing('0')[0]

def test_language_and_pda():
    ast,tokens,trace=compile_program('DATASET x; CLEAN { REMOVE_DUPLICATES; }')
    assert ast['dataset']=='x'
    assert run_pda_brace_trace(tokens)['status']=='accepted'
