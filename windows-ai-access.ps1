$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName WindowsBase
$references = @(
  [System.Windows.Automation.AutomationElement].Assembly.Location,
  [System.Windows.Automation.ControlType].Assembly.Location,
  [System.Windows.Rect].Assembly.Location
) | Select-Object -Unique
Add-Type -Path (Join-Path $PSScriptRoot 'windows-ai-access.cs') -ReferencedAssemblies $references
function Target-From($value) {
  $target = New-Object Mau.Native.Target
  $target.id = [string]$value.id
  $target.handle = [long]$value.handle
  $target.pid = [int]$value.pid
  $target.title = [string]$value.title
  $target.process = [string]$value.process
  $target.started = [string]$value.started
  return $target
}
while ($null -ne ($line = [Console]::ReadLine())) {
  $request = $null
  try {
    $request = ConvertFrom-Json -InputObject $line
    switch ($request.method) {
      'windows' { $result = @{ ok = $true; windows = @([Mau.Native.Access]::Windows()) } }
      'read' { $result = [Mau.Native.Access]::Read((Target-From $request.target)) }
      'open' { [Mau.Native.Access]::Open((Target-From $request.target)); $result = @{ ok = $true } }
      'reply' {
        $guards = @($request.guards | ForEach-Object {
          $guard = New-Object Mau.Native.Guard
          $guard.id = [string]$_.id; $guard.name = [string]$_.name; $guard
        })
        $timeline = @($request.timeline | ForEach-Object {
          $guard = New-Object Mau.Native.Guard
          $guard.id = [string]$_.id; $guard.name = [string]$_.name; $guard
        })
        [Mau.Native.Access]::Reply((Target-From $request.target), [string]$request.contextKey,
          [string]$request.composerId, [Mau.Native.Guard[]]$guards, [Mau.Native.Guard[]]$timeline, [string]$request.text)
        $result = @{ ok = $true }
      }
      default { throw 'Onbekende opdracht.' }
    }
    $response = @{ id = $request.id; result = $result }
  } catch {
    $response = @{ id = $request.id; result = @{ ok = $false; error = $_.Exception.Message } }
  }
  [Console]::WriteLine((ConvertTo-Json -InputObject $response -Depth 10 -Compress))
}
