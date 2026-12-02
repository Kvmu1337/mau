; language: Inno Setup Script, file: installer/mau.iss, target: Windows 10/11 x64
; Builds the Mau setup .exe. Per-user install, no admin: the same folder the app would pick
; for itself (%LOCALAPPDATA%\Programs\Mau), so self-install sees it is already home and just runs.
;
;   ISCC.exe /DStagingDir="C:\path\to\Mau" /DAppVersion=1.2.0 installer\mau.iss
;
; StagingDir is a portable Mau folder: Mau.exe, resources\app\... next to it.
; Uninstallable=no is deliberate: Mau registers itself under HKCU\...\Uninstall\Mau on first start
; (uninstall-main.cjs) and its --uninstall also removes hooks, shortcuts and the folder. A second
; uninstaller entry from Inno would only show "Mau" twice in Settings > Apps.

#ifndef AppVersion
  #define AppVersion "1.2.0"
#endif
#ifndef OutputDir
  #define OutputDir "..\dist"
#endif

[Setup]
AppId={{C4A0E2F1-6B7D-4E3A-9F2C-5A1D8B6E3F47}
AppName=Mau
AppVersion={#AppVersion}
AppVerName=Mau {#AppVersion}
AppPublisher=Kvmu1337
AppPublisherURL=https://github.com/Kvmu1337/mau
AppSupportURL=https://github.com/Kvmu1337/mau/issues
AppUpdatesURL=https://github.com/Kvmu1337/mau/releases
AppCopyright=MIT. Mochi stays.
DefaultDirName={localappdata}\Programs\Mau
DefaultGroupName=Mau
DisableProgramGroupPage=yes
DisableDirPage=auto
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#OutputDir}
OutputBaseFilename=Mau-Setup-{#AppVersion}
SetupIconFile=..\assets\icon.ico
UninstallDisplayIcon={app}\Mau.exe
Uninstallable=no
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
CloseApplications=no
VersionInfoVersion={#AppVersion}.0
VersionInfoProductName=Mau
VersionInfoCompany=Kvmu1337
VersionInfoDescription=Mau setup

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"; Flags: unchecked

[Files]
Source: "{#StagingDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Mau"; Filename: "{app}\Mau.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\Mau"; Filename: "{app}\Mau.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\Mau.exe"; Description: "Start Mau"; Flags: nowait postinstall skipifsilent

[Code]
// Mau is a tray app and usually running while someone installs a newer build; its exe is locked then.
// Closing it first is the difference between a clean install and a retry loop on Mau.exe.
procedure CloseRunningMau();
var
  ResultCode: Integer;
begin
  Exec('taskkill.exe', '/IM Mau.exe /F', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
end;

function InitializeSetup(): Boolean;
begin
  CloseRunningMau();
  Result := True;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
    CloseRunningMau(); // the copy the wizard itself may have started, so [Run] starts the new one
end;
