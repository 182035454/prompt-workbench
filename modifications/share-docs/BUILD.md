# Rebuild Prompt Workbench 1.1.1 (Windows x64)

The source archive includes the complete upstream v2.11.9 source ZIP (AGPL-3.0-only) and the editable community modifications. `modifications/original` contains the exact pre-modification files used for patching; upstream main.js and preload.js match the tag byte for byte. The upstream archive contains its package lock, workspace configuration and full build instructions.

Build tools: Python 3.12 or later, Node.js 24 for tests, Inno Setup 7.1.1 (ChineseSimplified language file). Upstream rebuild tools and commands are in the upstream README/package scripts; use that source tree and lockfile to build a clean desktop runtime if not using the official v2.11.9 Windows release.

1. Extract `modifications` to a writable directory. Obtain the official Prompt Optimizer v2.11.9 Windows x64 runtime from https://github.com/linshenkx/prompt-optimizer/releases/tag/v2.11.9 . Do not use an application user-data directory as input.
2. `python build.py --base "PATH_TO_RUNTIME/resources/app.asar"` creates app.project-context.asar. This injects project context, usage metadata, review/research, UI and the subscription bridge. Files from `original` are used as the patch bases.
3. Run `node --test *.test.cjs` and `python -m unittest discover -p "test_*.py"` from the modifications directory.
4. Create `release-tools` and put these upstream artifacts there:
   - `python-3.14.10-embed-amd64.zip`: https://www.python.org/ftp/python/3.14.10/python-3.14.10-embed-amd64.zip
   - `upstream-v2.11.9.zip`: the included upstream source ZIP, or https://codeload.github.com/linshenkx/prompt-optimizer/zip/refs/tags/v2.11.9
   - `codex-LICENSE` and `codex-NOTICE`: LICENSE and NOTICE from https://github.com/openai/codex/tree/rust-v0.166.0
5. Obtain official npm package `@openai/codex@0.166.0-win32-x64` (the optional package installed by `@openai/codex@0.166.0`). Pass the directory containing its `vendor` directory to the next command. No credentials are required or read by packaging.
6. `python package_share.py --installed "PATH_TO_RUNTIME" --codex-package "PATH_TO_NATIVE_CODEX_PACKAGE"`
   To rebuild from an existing Prompt Workbench installation instead of the official artifacts, pass that folder as `--installed`, its `resources/codex` as `--codex-package` and its `resources/python` as `--python-dir`. Every reused runtime, Python and Codex file is checked against that installation's `文件校验.json`, and packaging stops on any mismatch. `upstream-v2.11.9.zip` is read from `release-tools` or, if absent, from the folder above `modifications` (the layout of the corresponding source archive).
   Add `--lang en` to stage the English edition in `release-build/PromptWorkbench-en` (English interface by default, `Read Me First.txt`, `Corresponding Source.zip` and `file-checksums.json`). Both editions share one AppId and profile folder; users can switch the language in settings.
7. Compile `share-installer.iss` using Inno Setup's `ISCC.exe`. It creates the installer in `分享给别人`. For the English edition run `ISCC.exe /DLang=en share-installer.iss`. Only the staged allowlisted runtime and public source are included. No AppData, logs, credentials, chat databases, .env or backup archives are copied.

The distribution changes the package version/name and uses `%APPDATA%/PromptWorkbench` for app data, registers a manual-only updater, uses bundled Python/Codex, and disables automatic drafting by default for new profiles. It does not change or ship the recipient's Codex login. The installed application includes this entire source archive.

`文件校验.json` (`file-checksums.json` in the English edition) lists runtime file SHA256 values. Verify a new build's payload and perform a clean-profile launch plus GUI checks before distribution. Cross-machine/account verification requires the recipient's own account; do not ship credentials to make tests pass.
