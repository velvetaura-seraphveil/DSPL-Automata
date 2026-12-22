"""Explicit finite automata and PDA trace used by the DSPL demonstration."""
MISSING={'','null','none','nan','na','n/a','n.a.','<na>','nil','missing'}

def _build_missing_dfa(words):
    transitions={}; accepting=set(); next_state=1
    for word in sorted(words):
        state=0
        for ch in word:
            key=(state,ch)
            if key not in transitions:
                transitions[key]=next_state; next_state+=1
            state=transitions[key]
        accepting.add(state)
    return transitions,accepting

_MISSING_TRANSITIONS,_MISSING_ACCEPTING=_build_missing_dfa(MISSING)

def classify_missing(value):
    """DFA recognizes a finite set of normalized missing-value lexemes via trie states."""
    text='' if value is None else str(value).strip().lower()
    state=0
    for ch in text:
        state=_MISSING_TRANSITIONS.get((state,ch),-1)
        if state==-1: return False, {'input':text,'final_state':'q_dead','accepted':False}
    ok=state in _MISSING_ACCEPTING
    return ok, {'input':text,'final_state':f'q{state}' if state>=0 else 'q_dead','accepted':ok}

def run_pda_brace_trace(tokens):
    stack=['Z0']; trace=[{'step':0,'state':'q_start','input':'ε','stack_before':'Z0','action':'initialize stack','stack_after':'Z0'}]
    state='q_scan'
    for i,t in enumerate(tokens,1):
        before=' '.join(stack); action='read terminal; stack unchanged'
        if t.value=='{': stack.append('{'); action='push { (enter block)'
        elif t.value=='}':
            if len(stack)>1 and stack[-1]=='{': stack.pop(); action='pop { (close block)'
            else: action='unmatched } (reject)'; state='q_reject'
        trace.append({'step':i,'state':state,'input':t.value,'stack_before':before,'action':action,'stack_after':' '.join(stack)})
        if state=='q_reject': break
    if state!='q_reject' and len(stack)==1: state='q_accept'
    elif state!='q_reject': state='q_reject'
    trace.append({'step':len(trace),'state':state,'input':'EOF','stack_before':' '.join(stack),'action':'accept iff only bottom marker remains','stack_after':' '.join(stack)})
    return {'status':'accepted' if state=='q_accept' else 'rejected','steps':trace,'note':'PDA stack trace for nested CLEAN/TRANSFORM/VISUALIZE blocks. The parser independently validates the full grammar.'}
