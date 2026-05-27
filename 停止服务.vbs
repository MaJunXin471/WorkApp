Set WshShell = WScript.CreateObject("WScript.Shell")

result = WshShell.Run("taskkill /F /IM python.exe", 0, True)

If result = 0 Then
    MsgBox "服务已停止", vbInformation, "停止服务"
Else
    MsgBox "未找到运行中的服务", vbExclamation, "停止服务"
End If
