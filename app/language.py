"""Small DSPL lexer and recursive-descent CFG parser."""
from dataclasses import dataclass
import re

class LanguageError(Exception): pass
@dataclass
class Token:
    kind:str; value:str; line:int; col:int
TOKEN_RE=re.compile(r'(?P<SPACE>[ \t\r]+)|(?P<NEWLINE>\n)|(?P<COMMENT>#[^\n]*)|(?P<STRING>"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\')|(?P<NUMBER>\d+(?:\.\d+)?)|(?P<OP>>=|<=|==|!=|>|<|\*)|(?P<PUNCT>[{}();,:])|(?P<ID>[A-Za-z_][A-Za-z0-9_]*)|(?P<OTHER>.)')
KEYWORDS={'DATASET','CLEAN','TRANSFORM','VISUALIZE','HANDLE_MISSING','USING','REMOVE_DUPLICATES','NORMALIZE','ENCODE','CREATE','AS','FILTER','GREATER_THAN','LESS_THAN','SELECT','HISTOGRAM','BAR','SCATTER','VS','CORRELATION','MEAN','MEDIAN','MODE','DROP','MINMAX','STANDARD','LABEL','ONEHOT','TRUE','FALSE'}

def lex(source):
    out=[]; line=1; col=1
    for m in TOKEN_RE.finditer(source):
        kind=m.lastgroup; val=m.group()
        if kind in {'SPACE','COMMENT'}: col+=len(val); continue
        if kind=='NEWLINE': line+=1; col=1; continue
        if kind=='OTHER': raise LanguageError(f'Lexical error at line {line}, column {col}: unexpected character {val!r}.')
        if kind=='ID': kind='KEYWORD' if val.upper() in KEYWORDS else 'IDENT'; val=val.upper() if kind=='KEYWORD' else val
        out.append(Token(kind,val,line,col)); col+=len(m.group())
    out.append(Token('EOF','EOF',line,col)); return out

class Parser:
    def __init__(self,tokens): self.t=tokens; self.i=0; self.trace=[]
    def cur(self): return self.t[self.i]
    def eat(self,val=None,kind=None):
        t=self.cur()
        if (val is not None and t.value!=val) or (kind is not None and t.kind!=kind):
            expected=val if val is not None else kind
            raise LanguageError(f'Syntax error at line {t.line}, column {t.col}: expected {expected}, found {t.value!r}.')
        self.i+=1; self.trace.append({'rule':'match','symbol':t.value,'position':f'{t.line}:{t.col}'}); return t
    def ident(self): return self.eat(kind='IDENT').value
    def parse(self):
        self.trace.append({'rule':'Program → DATASET identifier ; Statement*','symbol':'Program'})
        self.eat('DATASET'); dataset=self.ident(); self.eat(';'); statements=[]
        while self.cur().kind!='EOF': statements.append(self.statement())
        if not statements: raise LanguageError('A program needs at least one CLEAN, TRANSFORM or VISUALIZE block.')
        return {'dataset':dataset,'statements':statements}
    def statement(self):
        head=self.cur().value
        if head not in {'CLEAN','TRANSFORM','VISUALIZE'}: raise LanguageError(f'Syntax error at line {self.cur().line}: expected CLEAN, TRANSFORM or VISUALIZE block, found {head!r}.')
        self.eat(head); self.eat('{'); ops=[]
        while self.cur().value!='}':
            if self.cur().kind=='EOF': raise LanguageError(f'Syntax error: missing }} for {head} block.')
            ops.append(self.operation(head))
        self.eat('}'); self.trace.append({'rule':f'{head} → {{ Operation* }}','symbol':head})
        return {'block':head,'operations':ops}
    def operation(self,block):
        cmd=self.cur().value
        if block=='CLEAN':
            if cmd=='REMOVE_DUPLICATES': self.eat(cmd); self.eat(';'); return {'op':cmd}
            if cmd=='HANDLE_MISSING':
                self.eat(cmd); col=self.ident(); self.eat('USING'); strategy=self.cur().value; self.eat(strategy); self.eat(';')
                if strategy not in {'MEAN','MEDIAN','MODE','DROP'}: raise LanguageError(f'Unsupported missing strategy {strategy}.')
                return {'op':cmd,'column':col,'strategy':strategy}
        if block=='TRANSFORM':
            if cmd=='NORMALIZE':
                self.eat(cmd); col=self.ident(); self.eat('USING'); method=self.cur().value; self.eat(method); self.eat(';')
                if method not in {'MINMAX','STANDARD'}: raise LanguageError(f'Unsupported normalization {method}.')
                return {'op':cmd,'column':col,'method':method}
            if cmd=='ENCODE':
                self.eat(cmd); col=self.ident(); self.eat('USING'); method=self.cur().value; self.eat(method); self.eat(';')
                if method not in {'LABEL','ONEHOT'}: raise LanguageError(f'Unsupported encoding {method}.')
                return {'op':cmd,'column':col,'method':method}
            if cmd=='FILTER':
                self.eat(cmd); col=self.ident(); comp=self.cur().value; self.eat(comp)
                if comp not in {'GREATER_THAN','LESS_THAN'}: raise LanguageError('FILTER supports GREATER_THAN or LESS_THAN.')
                val=self.eat(kind='NUMBER').value; self.eat(';'); return {'op':cmd,'column':col,'comparison':comp,'value':float(val)}
            if cmd=='SELECT':
                self.eat(cmd); cols=[self.ident()]
                while self.cur().value==',': self.eat(','); cols.append(self.ident())
                self.eat(';'); return {'op':cmd,'columns':cols}
            if cmd=='CREATE':
                self.eat(cmd); new=self.ident(); self.eat('AS'); left=self.ident(); self.eat('*'); right=self.ident(); self.eat(';')
                return {'op':cmd,'new_column':new,'left':left,'right':right}
        if block=='VISUALIZE':
            if cmd=='HISTOGRAM' or cmd=='BAR': self.eat(cmd); col=self.ident(); self.eat(';'); return {'op':cmd,'column':col}
            if cmd=='SCATTER': self.eat(cmd); x=self.ident(); self.eat('VS'); y=self.ident(); self.eat(';'); return {'op':cmd,'x':x,'y':y}
            if cmd=='CORRELATION': self.eat(cmd); self.eat(';'); return {'op':cmd}
        raise LanguageError(f'Unsupported operation {cmd!r} inside {block} block at line {self.cur().line}.')

def compile_program(source):
    tokens=lex(source); parser=Parser(tokens); ast=parser.parse(); return ast,tokens,parser.trace
