; Inno Setup script for MinRemote (https://jrsoftware.org/isinfo.php)
; Build:  python build.py   (runs this automatically when Inno Setup 6 is installed)
; or:     ISCC.exe /DAppVersion=1.0.0 installer\MinRemote.iss

#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

[Setup]
AppId={{6E0F3C1A-5B7D-4E8A-9C2F-4D1B7A3E9F21}
AppName=MinRemote
AppVersion={#AppVersion}
AppPublisher=MinRemote
DefaultDirName={autopf}\MinRemote
DefaultGroupName=MinRemote
DisableProgramGroupPage=yes
PrivilegesRequired=admin
OutputDir=..\dist
OutputBaseFilename=MinRemote-Setup
SetupIconFile=..\assets\minremote.ico
UninstallDisplayIcon={app}\MinRemote.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes
RestartApplications=no

[Tasks]
Name: "startup"; Description: "Start MinRemote when I sign in to Windows"; GroupDescription: "Options:"
Name: "firewall"; Description: "Allow phones on my private (home) Wi-Fi to connect (adds a firewall rule)"; GroupDescription: "Options:"
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Options:"; Flags: unchecked

[Files]
Source: "..\dist\MinRemote\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\MinRemote"; Filename: "{app}\MinRemote.exe"
Name: "{group}\Uninstall MinRemote"; Filename: "{uninstallexe}"
Name: "{autodesktop}\MinRemote"; Filename: "{app}\MinRemote.exe"; Tasks: desktopicon

[Run]
; the app writes its own per-user autostart entry, run as the signed-in user (not the elevating admin)
Filename: "{app}\MinRemote.exe"; Parameters: "--autostart on"; Flags: runasoriginaluser waituntilterminated; Tasks: startup
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""MinRemote"""; Flags: runhidden; Tasks: firewall
Filename: "{sys}\netsh.exe"; \
  Parameters: "advfirewall firewall add rule name=""MinRemote"" dir=in action=allow program=""{app}\MinRemote.exe"" enable=yes profile=private,domain"; \
  Flags: runhidden; Tasks: firewall; StatusMsg: "Adding firewall rule..."
Filename: "{app}\MinRemote.exe"; Description: "Start MinRemote now"; Flags: nowait postinstall skipifsilent runasoriginaluser

[UninstallRun]
Filename: "{sys}\taskkill.exe"; Parameters: "/F /IM MinRemote.exe"; Flags: runhidden; RunOnceId: "KillApp"
Filename: "{app}\MinRemote.exe"; Parameters: "--autostart off"; Flags: waituntilterminated; RunOnceId: "DelAutostart"
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""MinRemote"""; Flags: runhidden; RunOnceId: "DelFirewall"
