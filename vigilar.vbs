' Corre una revision del vigilante sin abrir ninguna ventana
Set f = CreateObject("Scripting.FileSystemObject")
CreateObject("WScript.Shell").Run "node """ & f.BuildPath(f.GetParentFolderName(WScript.ScriptFullName), "atlas.mjs") & """ vigilar", 0, True
