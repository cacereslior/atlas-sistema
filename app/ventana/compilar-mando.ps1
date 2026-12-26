# Compila el programa que mueve el mouse y pone el aviso, con el compilador que ya trae Windows
$d=$PSScriptRoot;$c="C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $c /nologo /codepage:65001 /target:winexe /platform:x64 /optimize "/win32icon:$d\atlas.ico" "/out:$d\Mando.exe" "$d\Mando.cs"
if($LASTEXITCODE){exit $LASTEXITCODE}
& $c /nologo /codepage:65001 /target:winexe /platform:x64 /optimize "/r:C:\Windows\Microsoft.NET\Framework64\v4.0.30319\WPF\System.Speech.dll" "/win32icon:$d\atlas.ico" "/out:$d\Oye.exe" "$d\Oye.cs"
exit $LASTEXITCODE
