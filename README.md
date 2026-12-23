# BM Console 0.2.0 for VI:MP

[Download bm_console.zip for Windows](https://github.com/BIGxMIGS/bm_console/releases/latest/download/bm_console.zip). Use the release asset. GitHub's source archives include developer and migration files.

1. Stop VI:MP and back up your server.
2. Extract **Start BM Console.bat** and **BM Console Files** beside **vimp-server.exe**.
3. Double-click **Start BM Console.bat**. Keep that window open. Use this launcher each time.

The installer backs up server.cfg and sets up the bridge. Open the selected **BM Console Files/private/first-login.txt** and save your credentials before signing in. The file disappears after the first owner login. Keep private and bridge.json secret.

Open [the panel](http://127.0.0.1:40120) on the host. On a VPS use Remote Desktop or a secure tunnel. F11 opens staff tools and Tab switches panels. Review group.admin in permissions.cfg. Assigned Staff groups replace ACE permissions until unassigned.

Windows PowerShell 5.1 and .NET Framework 4.8 are required. For custom paths or HTTPS, run `"Start BM Console.bat" setup` in Command Prompt. For a password reset stop the panel and use `"Start BM Console.bat" account`.

**Upgrading from 0.1.x** — Back up, stop the game, choose **Settings → Update console** and restart the previous manager once. Use the generated BAT on future starts. Keep the previous runtime until each old account has signed in once. Older automated launchers may still use it to start PowerShell. New installations need no Node.js.
