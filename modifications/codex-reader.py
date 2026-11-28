"""Read only local Codex titles and selected conversation messages; never credentials."""
import json, os, pathlib, sqlite3, sys, datetime

def comparison_path(resolved):
    """Compare resolved Windows paths using one spelling; keep original for I/O."""
    text=str(resolved)
    if os.name=='nt':
        if text[:8].lower()=='\\\\?\\unc\\':
            text='\\\\'+text[8:]
        elif text.startswith('\\\\?\\') and len(text)>6 and text[4].isalpha() and text[5:7]==':\\':
            text=text[4:]
    return pathlib.Path(text)

def attach_projects(rows, state, db_projects):
    projects={p['id']:dict(p) for p in db_projects}
    projects.update(state.get('local-projects',{}))
    order=state.get('project-order',[])
    assignments=state.get('thread-project-assignments',{})
    ungrouped=set(state.get('projectless-thread-ids',[]))
    for row in rows:
        assigned=assignments.get(row['id'],{}).get('projectId')
        pid=assigned or (None if row['id'] in ungrouped else row.get('project_id'))
        project=projects.get(pid,{})
        row['projectId']=pid if project else 'ungrouped'
        row['projectName']=project.get('name') or '未分组'
        row['projectOrder']=order.index(pid) if pid in order else (len(order)+project.get('position',100) if project else 10000)
    return rows

MISSING_RECORD='这段对话在本机没有文字记录，可能只保存在云端，或迁移时没有带过来。请先在 Codex 桌面端打开它，再回到这里刷新对话列表。'

def session_roots(home):
    return [(home/'sessions').resolve(),(home/'archived_sessions').resolve()]

def record_status(rollout_path, thread_id, roots):
    """Return 'ok', 'missing' or 'outside' for a recorded rollout path.

    Files inside the Codex session folders are accepted as before. A file elsewhere
    (for example a migrated sessions folder) is accepted only when it is a regular
    rollout-*-<thread id>.jsonl file, so the reader never opens arbitrary paths.
    """
    if not rollout_path: return 'missing'
    try:
        p=pathlib.Path(rollout_path).resolve()
        if not p.is_file(): return 'missing'
    except OSError: return 'missing'
    comparable=comparison_path(p)
    if any(comparable.is_relative_to(comparison_path(r)) for r in roots): return 'ok'
    name=p.name.lower()
    if thread_id and name.startswith('rollout-') and name.endswith('-'+str(thread_id).lower()+'.jsonl'): return 'ok'
    return 'outside'

def read_messages(path, limit=45000):
    messages=[]
    replies=[];facts=[];activity='unknown';last_message_at=''
    with path.open(encoding='utf-8') as f:
        for line_no,line in enumerate(f,1):
            try: row=json.loads(line)
            except (ValueError,TypeError): continue
            p=row.get('payload',{})
            if row.get('type')=='event_msg':
                if p.get('type')=='task_started':activity='running'
                elif p.get('type') in ('task_complete','turn_aborted'):activity='idle'
            if row.get('type')!='response_item' or p.get('type')!='message': continue
            role=p.get('role')
            channel=p.get('channel') or p.get('phase') or ('final' if role=='assistant' else 'user')
            if role not in ('user','assistant') or channel in ('analysis','summary'): continue
            if channel=='final_answer':channel='final'
            content=p.get('content',[])
            text='\n'.join(c.get('text','') for c in content if isinstance(c,dict) and c.get('type') in ('input_text','output_text','text')).strip()
            if not text: continue
            if role=='user' and text.startswith(('# AGENTS.md instructions','<environment_context>','<external_codex_apps_open_page>')): continue
            messages.append(('用户' if role=='user' else '助手')+'：'+text)
            last_message_at=row.get('timestamp','')
            facts.append({'id':'m'+str(line_no),'role':role,'channel':channel,'timestamp':last_message_at,'text':text})
            if role=='assistant':
                replies.append({'text':text[:12000],'truncated':len(text)>12000,'timestamp':row.get('timestamp',''),'channel':channel})
                replies=replies[-8:]
    total=len(messages); selected=[]; count=0
    for m in reversed(messages):
        if count+len(m)+2>limit:
            if not selected: selected.append('[此条前文已省略]\n'+m[-(limit-30):])
            break
        selected.append(m);count+=len(m)+2
    selected.reverse()
    selected_facts=facts[-len(selected):] if selected else []
    if selected_facts and len(selected_facts[0]['text'])>limit:selected_facts[0]={**selected_facts[0],'text':selected_facts[0]['text'][-(limit-30):]}
    stat=path.stat()
    return {'text':'\n\n'.join(selected),'totalMessages':total,'includedMessages':len(selected),'truncated':len(selected)<total or any(x.startswith('[此条') for x in selected),'recentReplies':replies,'messages':selected_facts,'activity':activity,'lastMessageAt':last_message_at,'snapshotAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'recordVersion':'v2:'+str(stat.st_size)+':'+str(stat.st_mtime_ns)}

def main():
    home=pathlib.Path(os.environ.get('CODEX_HOME',str(pathlib.Path.home()/'.codex')))
    db=home/'state_5.sqlite'
    if not db.exists():
        if sys.argv[1]=='list': return []
        raise ValueError('尚无本机 Codex 对话记录，请先在 Codex 桌面端打开需要参考的对话。')
    c=sqlite3.connect(db.as_uri()+'?mode=ro',uri=True,timeout=5)
    c.row_factory=sqlite3.Row
    titles={}
    try:
        for l in (home/'session_index.jsonl').open(encoding='utf8'):
            try:
                x=json.loads(l);titles[x['id']]=x.get('thread_name','')
            except (ValueError,KeyError): pass
    except OSError: pass
    if sys.argv[1]=='list':
        rows=c.execute('SELECT id,title,name,cwd,updated_at,archived,project_id,source,rollout_path FROM threads WHERE agent_role IS NULL OR agent_role = ? ORDER BY updated_at DESC',('',)).fetchall()
        roots=session_roots(home)
        result=[]
        for row in rows:
            x=dict(row)
            try: source=json.loads(x.pop('source'))
            except (ValueError,TypeError): source={}
            if isinstance(source,dict) and 'subagent' in source: continue
            x['hasRecord']=record_status(x.pop('rollout_path'),x['id'],roots)=='ok'
            x['searchText']=x['title'][:1000]
            x['title']=titles.get(x['id']) or x.pop('name') or x['title'] or '未命名对话'
            x['title']=x['title'][:240];result.append(x)
        try: state=json.loads((home/'.codex-global-state.json').read_text(encoding='utf8'))
        except (OSError,ValueError): state={}
        db_projects=[dict(row) for row in c.execute('SELECT id,name,position FROM projects')]
        return attach_projects(result,state,db_projects)
    row=c.execute('SELECT id,title,cwd,rollout_path FROM threads WHERE id=?',(sys.argv[2],)).fetchone()
    if not row: raise ValueError('找不到指定对话')
    if sys.argv[1]=='stat':
        if record_status(row['rollout_path'],row['id'],session_roots(home))!='ok': return {'recordVersion':'','hasRecord':False}
        st=pathlib.Path(row['rollout_path']).resolve().stat()
        return {'recordVersion':'v2:'+str(st.st_size)+':'+str(st.st_mtime_ns),'hasRecord':True}
    status=record_status(row['rollout_path'],row['id'],session_roots(home))
    # Resolve first so symlinks/junctions cannot hide a path outside allowed roots.
    if status=='missing': raise ValueError(MISSING_RECORD)
    if status!='ok': raise ValueError('对话记录不在本机 Codex 日志目录内')
    p=pathlib.Path(row['rollout_path']).resolve()
    result=read_messages(p)
    result.update(id=row['id'],title=titles.get(row['id']) or row['title'],cwd=row['cwd'])
    if not result['text']: raise ValueError('此对话没有可导入的本地文字记录，可能尚未同步到本机')
    return result

if __name__=='__main__':
    try: print(json.dumps({'ok':True,'data':main()},ensure_ascii=True))
    except Exception as e: print(json.dumps({'ok':False,'error':str(e)},ensure_ascii=True))
