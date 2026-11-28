import importlib.util,pathlib,tempfile,json,unittest
spec=importlib.util.spec_from_file_location('reader',pathlib.Path(__file__).with_name('codex-reader.py'));reader=importlib.util.module_from_spec(spec);spec.loader.exec_module(reader)
class ReaderTests(unittest.TestCase):
 def test_current_desktop_phase_marks_progress_and_excludes_private_channels(self):
  with tempfile.TemporaryDirectory() as d:
   p=pathlib.Path(d)/'phase.jsonl'
   rows=[{'type':'response_item','payload':{'type':'message','role':'assistant','phase':phase,'content':[{'type':'output_text','text':text}]}} for phase,text in [('final_answer','上轮完成'),('commentary','当前回放仍有穿模'),('analysis','PRIVATE')]]
   p.write_text('\n'.join(map(json.dumps,rows)),encoding='utf8')
   x=reader.read_messages(p);self.assertEqual(x['recentReplies'][-1]['channel'],'commentary');self.assertEqual(x['messages'][0]['channel'],'final');self.assertNotIn('PRIVATE',x['text'])
 def test_visible_messages_only_and_explicit_truncation(self):
  with tempfile.TemporaryDirectory() as d:
   p=pathlib.Path(d)/'chat.jsonl'
   rows=[]
   for role,channel,text in [('user',None,'需求A'),('assistant','analysis','SECRET_REASONING'),('assistant','final','答复B'),('user',None,'新目标C')]:
    rows.append({'type':'response_item','payload':{'type':'message','role':role,'channel':channel,'content':[{'type':'input_text','text':text}]}})
   rows.append({'type':'response_item','payload':{'type':'function_call_output','output':'SECRET_TOOL'}})
   p.write_text('\n'.join(map(json.dumps,rows))+'\n{unfinished',encoding='utf8')
   x=reader.read_messages(p);self.assertEqual(x['totalMessages'],3);self.assertNotIn('SECRET',x['text']);self.assertIn('新目标C',x['text']);self.assertFalse(x['truncated'])
   self.assertEqual([r['text'] for r in x['recentReplies']],['答复B'])
   self.assertEqual(x['recentReplies'][0]['channel'],'final')
   self.assertTrue(reader.read_messages(p,15)['truncated'])
 def test_running_snapshot_has_stable_evidence_ids_and_latest_progress(self):
  with tempfile.TemporaryDirectory() as d:
   p=pathlib.Path(d)/'live.jsonl'
   rows=[{'type':'event_msg','payload':{'type':'task_started'}},
    {'type':'response_item','timestamp':'2026-11-13T10:00:00Z','payload':{'type':'message','role':'assistant','channel':'final','content':[{'type':'output_text','text':'穿模已经修复。'}]}},
    {'type':'response_item','timestamp':'2026-11-13T10:01:00Z','payload':{'type':'message','role':'assistant','channel':'commentary','content':[{'type':'output_text','text':'回放仍有袖口穿模，继续修复。'}]}}]
   p.write_text('\n'.join(map(json.dumps,rows))+'\n{partial',encoding='utf8')
   x=reader.read_messages(p);self.assertEqual(x['messages'][-1]['id'],'m3');self.assertEqual(x['recentReplies'][-1]['channel'],'commentary');self.assertEqual(x['activity'],'running');self.assertEqual(x['lastMessageAt'],'2026-11-13T10:01:00Z')
   self.assertEqual(reader.read_messages(p)['messages'][-1]['id'],'m3')
if __name__=='__main__': unittest.main()
