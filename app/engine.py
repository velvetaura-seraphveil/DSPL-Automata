import pandas as pd, numpy as np
from .automata import classify_missing
from .workflow import WorkflowFSM

def profile_frame(df):
    missing={str(c):int(df[c].apply(lambda x:classify_missing(x)[0]).sum()) for c in df.columns}
    affected=int(df.apply(lambda row:any(classify_missing(v)[0] for v in row),axis=1).sum()) if len(df) else 0
    return {'rows':int(len(df)),'columns':int(len(df.columns)),'missing_cells':sum(missing.values()),'affected_rows':affected,'duplicate_rows':int(df.duplicated().sum()),'missing_by_column':missing,'dtypes':{str(c):str(t) for c,t in df.dtypes.items()}}

def execute_program(df,ast):
    events=[]; charts=[]; before=profile_frame(df); fsm=WorkflowFSM()
    for block in ast['statements']:
        events.append({'state':block['block'],'status':'entered','message':f"Entered {block['block']} state."})
        if block['block']=='CLEAN':
            fsm.advance('CLEAN')
            for op in block['operations']:
                if op['op']=='REMOVE_DUPLICATES':
                    n=int(df.duplicated().sum()); df=df.drop_duplicates().reset_index(drop=True); events.append({'state':'CLEAN','status':'success','message':f'Removed {n} duplicate rows.'})
                elif op['op']=='HANDLE_MISSING':
                    c=op['column']; st=op['strategy']
                    if c not in df: raise ValueError(f'Column {c!r} does not exist.')
                    mask=df[c].apply(lambda x:classify_missing(x)[0]); n=int(mask.sum())
                    if st=='DROP': df=df.loc[~mask].copy()
                    else:
                        series=df.loc[~mask,c]
                        if series.empty: raise ValueError(f'Cannot impute {c}: no non-missing values.')
                        if st in {'MEAN','MEDIAN'}:
                            nums=pd.to_numeric(series,errors='coerce')
                            if nums.notna().sum()==0: raise ValueError(f'{st} requires numeric values in {c}.')
                            fill=nums.mean() if st=='MEAN' else nums.median()
                        else: fill=series.mode(dropna=True).iloc[0]
                        df.loc[mask,c]=fill
                    events.append({'state':'CLEAN','status':'success','message':f'{st}: handled {n} missing values in {c}.'})
            fsm.advance('CLEAN_DONE'); fsm.advance('PASS')
        elif block['block']=='TRANSFORM':
            # Mandatory quality gate: no missing values or exact duplicate rows before transforms.
            p=profile_frame(df)
            if fsm.state not in {'VALIDATED','TRANSFORMED'}:
                fsm.advance('VALIDATE')
                if p['missing_cells'] or p['duplicate_rows']:
                    fsm.advance('FAIL')
                    raise ValueError(f"Transformation blocked by FSM: dataset has {p['missing_cells']} missing cells and {p['duplicate_rows']} duplicate rows. Run CLEAN first or upload clean data.")
                fsm.advance('PASS')
            fsm.advance('TRANSFORM')
            for op in block['operations']:
                if op['op']=='NORMALIZE':
                    c=op['column'];
                    if c not in df: raise ValueError(f'Column {c!r} does not exist.')
                    x=pd.to_numeric(df[c],errors='coerce')
                    if x.isna().any(): raise ValueError(f'NORMALIZE requires numeric, non-missing column {c}.')
                    if op['method']=='MINMAX':
                        span=x.max()-x.min(); df[c]=(x-x.min())/span if span else 0.0
                    else:
                        sd=x.std(ddof=0); df[c]=(x-x.mean())/sd if sd else 0.0
                    events.append({'state':'TRANSFORM','status':'success','message':f"{op['method']} normalization applied to {c}."})
                elif op['op']=='ENCODE':
                    c=op['column'];
                    if c not in df: raise ValueError(f'Column {c!r} does not exist.')
                    if op['method']=='LABEL': df[c]=pd.factorize(df[c])[0]
                    else:
                        d=pd.get_dummies(df[c],prefix=c,dtype=int); df=df.drop(columns=[c]).join(d)
                    events.append({'state':'TRANSFORM','status':'success','message':f"{op['method']} encoding applied to {c}."})
                elif op['op']=='FILTER':
                    c=op['column'];
                    if c not in df: raise ValueError(f'Column {c!r} does not exist.')
                    x=pd.to_numeric(df[c],errors='coerce'); old=len(df)
                    df=df.loc[x>op['value'] if op['comparison']=='GREATER_THAN' else x<op['value']].copy()
                    events.append({'state':'TRANSFORM','status':'success','message':f'Filter retained {len(df)} of {old} rows.'})
                elif op['op']=='SELECT':
                    absent=[c for c in op['columns'] if c not in df]
                    if absent: raise ValueError(f'Unknown columns: {absent}.')
                    df=df[op['columns']].copy(); events.append({'state':'TRANSFORM','status':'success','message':f"Selected {len(op['columns'])} columns."})
                elif op['op']=='CREATE':
                    a,b=op['left'],op['right'];
                    if a not in df or b not in df: raise ValueError(f'CREATE references missing column(s): {a}, {b}.')
                    df[op['new_column']]=pd.to_numeric(df[a],errors='raise')*pd.to_numeric(df[b],errors='raise')
                    events.append({'state':'TRANSFORM','status':'success','message':f"Created {op['new_column']} = {a} * {b}."})
            fsm.advance('TRANSFORM_DONE')
        elif block['block']=='VISUALIZE':
            fsm.advance('VISUALIZE')
            for op in block['operations']:
                charts.append(op); events.append({'state':'VISUALIZE','status':'success','message':f"Visualization instruction queued: {op['op']}"})
            fsm.advance('VISUALIZE_DONE')
        events.append({'state':block['block'],'status':'completed','message':f"{block['block']} state completed."})
    after=profile_frame(df)
    chart_data=[]
    for spec in charts:
        kind=spec['op']
        if kind=='HISTOGRAM':
            c=spec['column']
            if c not in df: raise ValueError(f'Visualization column {c!r} does not exist.')
            values=pd.to_numeric(df[c],errors='coerce').dropna()
            if values.empty: raise ValueError(f'HISTOGRAM requires numeric values in {c}.')
            counts,edges=np.histogram(values,bins=min(10,max(3,int(np.sqrt(len(values))))))
            chart_data.append({'type':'bar','title':f'Histogram · {c}','labels':[f'{edges[i]:.2f}–{edges[i+1]:.2f}' for i in range(len(counts))],'values':[int(x) for x in counts]})
        elif kind=='BAR':
            c=spec['column']
            if c not in df: raise ValueError(f'Visualization column {c!r} does not exist.')
            counts=df[c].astype(str).value_counts().head(12)
            chart_data.append({'type':'bar','title':f'Category counts · {c}','labels':counts.index.tolist(),'values':[int(x) for x in counts.values]})
        elif kind=='SCATTER':
            x,y=spec['x'],spec['y']
            if x not in df or y not in df: raise ValueError(f'SCATTER references missing columns: {x}, {y}.')
            pair=df[[x,y]].apply(pd.to_numeric,errors='coerce').dropna().head(150)
            chart_data.append({'type':'scatter','title':f'{x} vs {y}','x_label':x,'y_label':y,'points':[[float(a),float(b)] for a,b in pair.to_numpy()]})
        elif kind=='CORRELATION':
            numeric=df.select_dtypes(include='number')
            if numeric.shape[1]<2: raise ValueError('CORRELATION requires at least two numeric columns.')
            corr=numeric.corr().round(3).fillna(0)
            chart_data.append({'type':'matrix','title':'Numeric correlation matrix','labels':list(map(str,corr.columns)),'values':corr.values.tolist()})
    return {'df':df,'events':events,'summary':{'rows_before':before['rows'],'rows_after':after['rows'],'columns_after':after['columns'],'missing_before':before['missing_cells'],'missing_after':after['missing_cells'],'duplicates_before':before['duplicate_rows'],'duplicates_after':after['duplicate_rows']},'visualization':charts,'chart_data':chart_data,'workflow_trace':fsm.trace}
