# 迁移目录中的记录、缺失记录的提示，以及列表里的 hasRecord 标记。
import json, os, pathlib, sqlite3, subprocess, sys, tempfile, unittest
from contextlib import closing
from unittest.mock import patch

READER = pathlib.Path(__file__).with_name('codex-reader.py')
TID = '0f1e2d3c-aaaa-4bbb-8ccc-123456789abc'
LINE = json.dumps({'type': 'response_item', 'payload': {'type': 'message', 'role': 'user', 'content': [{'type': 'input_text', 'text': '修复回收跳帧'}]}})


class RecordTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.root = pathlib.Path(self.temp.name)
        self.home = self.root / 'codex'; (self.home / 'sessions').mkdir(parents=True)
        with closing(sqlite3.connect(self.home / 'state_5.sqlite')) as c:
            c.execute('create table threads(id text,title text,name text,cwd text,updated_at int,archived int,project_id text,source text,rollout_path text,agent_role text)')
            c.execute('create table projects(id text,name text,position int)')
        env = patch.dict(os.environ, {'CODEX_HOME': str(self.home)}); env.start(); self.addCleanup(env.stop)

    def thread(self, rollout, tid=TID):
        with closing(sqlite3.connect(self.home / 'state_5.sqlite')) as c:
            c.execute('delete from threads')
            c.execute('insert into threads values(?,?,?,?,?,?,?,?,?,?)', (tid, '测试对话', None, 'C:/Project', 1, 0, None, '{}', str(rollout), None))
            c.commit()

    def run_reader(self, *args):
        result = json.loads(subprocess.check_output([sys.executable, str(READER), *args]))
        if not result['ok']: raise ValueError(result['error'])
        return result['data']

    def write(self, path):
        path.parent.mkdir(parents=True, exist_ok=True); path.write_text(LINE, encoding='utf8'); return path

    def test_migrated_record_named_after_the_thread_is_readable_and_listed(self):
        p = self.write(self.root / 'LiveMigrated' / 'Sessions2026' / f'rollout-2026-10-14T10-00-00-{TID}.jsonl')
        self.thread(p)
        self.assertEqual(self.run_reader('read', TID)['text'], '用户：修复回收跳帧')
        self.assertTrue(self.run_reader('list')[0]['hasRecord'])

    def test_file_outside_the_session_folders_with_another_name_is_still_rejected(self):
        for name in ['notes.jsonl', f'rollout-2026-10-14-{TID}.txt', 'rollout-2026-10-14-11111111-2222-4333-8444-555555555555.jsonl']:
            p = self.write(self.root / 'elsewhere' / name)
            self.thread(p)
            with self.assertRaisesRegex(ValueError, '不在本机'): self.run_reader('read', TID)
            self.assertFalse(self.run_reader('list')[0]['hasRecord'])

    def test_missing_record_explains_what_to_do(self):
        self.thread(self.home / 'sessions' / f'rollout-x-{TID}.jsonl')
        with self.assertRaisesRegex(ValueError, '没有文字记录'): self.run_reader('read', TID)
        self.assertFalse(self.run_reader('list')[0]['hasRecord'])

    def test_stat_reports_the_same_record_version_as_read_without_reading_messages(self):
        p = self.write(self.home / 'sessions' / f'rollout-x-{TID}.jsonl')
        self.thread(p)
        version = self.run_reader('stat', TID)
        self.assertTrue(version['hasRecord'])
        self.assertEqual(version['recordVersion'], self.run_reader('read', TID)['recordVersion'])
        p.write_text(LINE + '\n' + LINE, encoding='utf8')
        self.assertNotEqual(self.run_reader('stat', TID)['recordVersion'], version['recordVersion'])
        self.thread(self.home / 'sessions' / 'missing.jsonl')
        self.assertEqual(self.run_reader('stat', TID), {'recordVersion': '', 'hasRecord': False})

    def test_record_inside_the_session_folder_keeps_working(self):
        p = self.write(self.home / 'sessions' / '2026' / '11' / 'chat.jsonl')
        self.thread(p)
        self.assertEqual(self.run_reader('read', TID)['totalMessages'], 1)
        self.assertTrue(self.run_reader('list')[0]['hasRecord'])


if __name__ == '__main__':
    unittest.main()
