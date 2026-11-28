import unittest, tempfile, subprocess, os, json, sys
from pathlib import Path
class CleanInstallTest(unittest.TestCase):
    def test_no_codex_install_returns_empty_list_without_creating_database(self):
        with tempfile.TemporaryDirectory() as td:
            result=subprocess.run([sys.executable,'codex-reader.py','list'],env={**os.environ,'CODEX_HOME':td},capture_output=True,text=True,check=True)
            self.assertEqual(json.loads(result.stdout),{'ok':True,'data':[]})
            self.assertEqual(list(Path(td).iterdir()),[])
