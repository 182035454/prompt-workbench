; Prompt Workbench community installer. Chinese by default; ISCC /DLang=en share-installer.iss builds the English edition.
#ifndef Lang
  #define Lang "zh"
#endif
#if Lang == "en"
  #define AppTitle "Prompt Workbench"
  #define VerName "Prompt Workbench 1.1.1 Community Edition"
  #define Stage "release-build\PromptWorkbench-en"
  #define ReadMe "Read Me First.txt"
  #define ReadMeIcon "Read Me First"
  #define OutName "PromptWorkbench-1.1.1-Windows-x64-Setup"
#else
  #define AppTitle "提示词工作台"
  #define VerName "提示词工作台 1.1.1 分享版"
  #define Stage "release-build\PromptWorkbench"
  #define ReadMe "使用前请读.txt"
  #define ReadMeIcon "使用说明"
  #define OutName "提示词工作台-1.1.1-Windows-x64-安装包"
#endif

[Setup]
AppId={{D01B39D6-FA18-4C79-9F5A-BE5E2CD97C16}
AppName={#AppTitle}
AppVersion=1.1.1
AppVerName={#VerName}
AppPublisher=Prompt Workbench Community Build
DefaultDirName={localappdata}\Programs\PromptWorkbench
DefaultGroupName={#AppTitle}
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=分享给别人
OutputBaseFilename={#OutName}
UninstallDisplayIcon={app}\PromptWorkbench.exe
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
DisableProgramGroupPage=yes
LicenseFile={#Stage}\LICENSE-AGPL-3.0.txt
InfoBeforeFile=share-docs\{#ReadMe}
CloseApplications=yes
RestartApplications=no

[Languages]
#if Lang == "en"
Name: "english"; MessagesFile: "compiler:Default.isl"
#else
Name: "chinesesimplified"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"
#endif

[Tasks]
#if Lang == "en"
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"
#else
Name: "desktopicon"; Description: "创建桌面快捷方式"; GroupDescription: "快捷方式："
#endif

[Files]
Source: "{#Stage}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#AppTitle}"; Filename: "{app}\PromptWorkbench.exe"
Name: "{group}\{#ReadMeIcon}"; Filename: "{app}\{#ReadMe}"
#if Lang == "en"
Name: "{group}\Uninstall {#AppTitle}"; Filename: "{uninstallexe}"
#else
Name: "{group}\卸载提示词工作台"; Filename: "{uninstallexe}"
#endif
Name: "{autodesktop}\{#AppTitle}"; Filename: "{app}\PromptWorkbench.exe"; Tasks: desktopicon

[Run]
#if Lang == "en"
Filename: "{app}\PromptWorkbench.exe"; Description: "Open Prompt Workbench"; Flags: nowait postinstall skipifsilent
#else
Filename: "{app}\PromptWorkbench.exe"; Description: "打开提示词工作台"; Flags: nowait postinstall skipifsilent
#endif
