# BM Console 0.1.4 for VI:MP

[Download bm_console.zip](https://github.com/BIGxMIGS/bm_console/releases/latest/download/bm_console.zip) for Windows x64.

1. Stop VI:MP and back up your server.
2. Extract **Start BM Console.bat** and **BM Console Files** beside **vimp-server.exe**. Keep them together.
3. Double-click Start BM Console.bat. Leave that window open.

Your browser opens automatically. In the Explorer window, open the selected
**first-login.txt** in **BM Console Files/private**. Save the login before signing in.
The file is removed after you sign in. Never share private or bridge.json.

Use the same launcher next time. Leave the original server BAT closed.
If your browser stays closed, open http://127.0.0.1:40120 on the host.
On a VPS, use Remote Desktop. No ports need opening for the panel.

F11 opens the staff menu. Tab opens the full panel. Review group.admin
access in BM Console Files/permissions.cfg. Assigned Staff groups replace ACE
permissions until unassigned.

Already set up? Use Settings > Update console with the game stopped.
Keep your existing private folder and restart the manager.

The Windows ZIP includes its own Node.js runtime. No system install needed.
For custom paths, open PowerShell inside **BM Console Files** and run `./node.exe start.mjs setup` before first use. For account recovery, stop the manager and run `./node.exe start.mjs account`.
