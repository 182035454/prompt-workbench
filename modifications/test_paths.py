import importlib.util,json,os,pathlib,sqlite3,tempfile,unittest,subprocess,sys
from contextlib import closing
from unittest.mock import patch

spec=importlib.util.spec_from_file_location('reader',pathlib.Path(__file__).with_name('codex-reader.py'))
reader=importlib.util.module_from_spec(spec);spec.loader.exec_module(reader)

class PathTests(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
  self.home=pathlib.Path(self.temp.name)/'codex';self.home.mkdir()
  self.db=self.home/'state_5.sqlite'
  with closing(sqlite3.connect(self.db)) as c:
   c.execute('create table threads(id text,title text,cwd text,rollout_path text)')
  self.env=patch.dict(os.environ,{'CODEX_HOME':str(self.home)});self.env.start();self.addCleanup(self.env.stop)

 def import_path(self,folder,prefix=False):
  p=self.home/folder/'chat.jsonl';p.parent.mkdir(parents=True,exist_ok=True)
  p.write_text(json.dumps({'type':'response_item','payload':{'type':'message','role':'user','content':[{'type':'input_text','text':'修复锁瞑特效'}]}}),encoding='utf8')
  stored=('\\\\?\\'+str(p)) if prefix else str(p)
  with closing(sqlite3.connect(self.db)) as c:
   c.execute('delete from threads');c.execute('insert into threads values(?,?,?,?)',('chat','测试对话','C:/Project',stored))
   c.commit()
  result=json.loads(subprocess.check_output([sys.executable,str(pathlib.Path(reader.__file__)),'read','chat']))
  if not result['ok']:raise ValueError(result['error'])
  return result['data']

 @unittest.skipUnless(os.name=='nt','Windows long path test')
 def test_windows_long_prefix_imports_same_session(self):
  result=self.import_path('sessions/2026/11/13',True)
  self.assertEqual(result['text'],'用户：修复锁瞑特效')

 @unittest.skipUnless(os.name=='nt','Windows long path test')
 def test_windows_long_prefix_imports_archive(self):
  self.assertEqual(self.import_path('archived_sessions',True)['totalMessages'],1)

 def test_normal_session_still_imports(self):
  self.assertEqual(self.import_path('sessions')['totalMessages'],1)

 def test_similarly_named_sibling_is_rejected(self):
  with self.assertRaisesRegex(ValueError,'不在本机'):self.import_path('sessions-outside',os.name=='nt')

 def test_parent_escape_is_rejected(self):
  with self.assertRaisesRegex(ValueError,'不在本机'):self.import_path('sessions/../../outside',os.name=='nt')

if __name__=='__main__':unittest.main()
