Set WshShell = WScript.CreateObject("WScript.Shell")

pythonPath = "C:\Users\Legion\.workbuddy\binaries\python\envs\default\Scripts\python.exe"
serverPath = "E:\醋溜公司\文件分享\Code\server.py"
workDir = "E:\醋溜公司\文件分享"

WshShell.Run "cmd /c cd /d """ & workDir & """ && """ & pythonPath & """ """ & serverPath & """", 0, False

WScript.Sleep 2500

WshShell.Run "http://192.168.0.147:5000"

MsgBox "服务已启动！" & vbCrLf & vbCrLf & "本机: http://localhost:5000" & vbCrLf & "局域网: http://192.168.0.147:5000" & vbCrLf & vbCrLf & "关闭弹窗不会停止服务", vbInformation, "Waver的文件共享站"
