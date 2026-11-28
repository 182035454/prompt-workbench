import importlib.util,pathlib,unittest
spec=importlib.util.spec_from_file_location('reader',pathlib.Path(__file__).with_name('codex-reader.py'));reader=importlib.util.module_from_spec(spec);spec.loader.exec_module(reader)
class ProjectTests(unittest.TestCase):
 def test_explicit_sidebar_membership_beats_shared_directory(self):
  state={'local-projects':{'a':{'name':'示例项目甲'},'b':{'name':'示例项目乙'}},'project-order':['b','a'],'thread-project-assignments':{'one':{'projectId':'a'},'two':{'projectId':'b'}},'projectless-thread-ids':['free']}
  rows=[{'id':x,'cwd':'F:/示例项目甲','project_id':'db'} for x in ['one','two','free','other']]
  result=reader.attach_projects(rows,state,[{'id':'db','name':'数据库项目','position':9}])
  self.assertEqual([x['projectName'] for x in result],['示例项目甲','示例项目乙','未分组','数据库项目'])
  self.assertLess(result[1]['projectOrder'],result[0]['projectOrder'])
 def test_unknown_project_remains_findable_without_path_guess(self):
  result=reader.attach_projects([{'id':'x','cwd':'F:/示例项目甲','project_id':None}],{},[])
  self.assertEqual(result[0]['projectName'],'未分组')
if __name__=='__main__':unittest.main()
