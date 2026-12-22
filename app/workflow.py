"""Explicit finite-state controller for the DSPL processing lifecycle."""
class WorkflowFSM:
    TRANSITIONS = {
        'READY': {'CLEAN': 'CLEANING', 'VALIDATE': 'VALIDATING', 'VISUALIZE': 'VISUALIZING'},
        'CLEANING': {'CLEAN_DONE': 'VALIDATING'},
        'VALIDATING': {'PASS': 'VALIDATED', 'FAIL': 'BLOCKED'},
        'VALIDATED': {'CLEAN': 'CLEANING', 'TRANSFORM': 'TRANSFORMING', 'VISUALIZE': 'VISUALIZING', 'EXPORT_READY': 'EXPORT_READY'},
        'TRANSFORMING': {'TRANSFORM_DONE': 'TRANSFORMED'},
        'TRANSFORMED': {'TRANSFORM': 'TRANSFORMING', 'VISUALIZE': 'VISUALIZING', 'EXPORT_READY': 'EXPORT_READY'},
        'VISUALIZING': {'VISUALIZE_DONE': 'COMPLETE'},
        'COMPLETE': {'EXPORT_READY': 'EXPORT_READY'},
        'EXPORT_READY': {},
        'BLOCKED': {},
    }
    def __init__(self):
        self.state='READY'
        self.trace=[{'step':0,'from':'START','event':'INITIALIZE','to':'READY','accepted':True}]
    def advance(self,event):
        target=self.TRANSITIONS.get(self.state,{}).get(event)
        if target is None:
            self.trace.append({'step':len(self.trace),'from':self.state,'event':event,'to':self.state,'accepted':False})
            raise ValueError(f'FSM rejected event {event} from state {self.state}.')
        old=self.state; self.state=target
        self.trace.append({'step':len(self.trace),'from':old,'event':event,'to':target,'accepted':True})
        return target
