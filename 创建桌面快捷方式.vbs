Set WshShell = WScript.CreateObject("WScript.Shell")
strDesktop = WshShell.SpecialFolders("Desktop")

Set oLink = WshShell.CreateShortcut(strDesktop & "\文件共享站.lnk")
oLink.TargetPath = "wscript.exe"
oLink.Arguments = " ""E:\醋溜公司\文件分享\启动服务.vbs"""
oLink.WorkingDirectory = "E:\醋溜公司\文件分享"
oLink.IconLocation = "%SystemRoot%\System32\SHELL32.dll,4"
oLink.Description = "一键启动局域网文件共享服务"
oLink.Save

MsgBox "桌面快捷方式已创建！" & vbCrLf & vbCrLf & "名称: 文件共享站" & vbCrLf & "位置: 桌面", vbInformation, "创建成功"
