# BM Console 0.1.3 · VI:MP

[Download bm_console.zip](https://github.com/BIGxMIGS/bm_console/releases/latest/download/bm_console.zip) from Releases. GitHub’s **Source code** downloads are for developers.

## Start on Windows

1. Stop VI:MP, back up your server.
2. Extract the **bm_console** folder beside **vimp-server.exe**. The standard layout uses **server/server.cfg**. Keep the manager outside resources.
3. Double-click **Start BM Console.bat**. Allow the Node.js LTS install if prompted. If WinGet is unavailable, install [Node.js LTS](https://nodejs.org/) and double-click again.
4. Keep this window open. It starts VI:MP and opens [the panel](http://127.0.0.1:40120). Use this launcher each time and leave any separate server launcher closed. On a VPS use Remote Desktop or an SSH tunnel.

**Your username and password are in `bm_console\private\first-login.txt` on the server.** Save them before signing in. The file is created at setup and deleted after your first owner login. No player needs to join. Never share the private folder or bridge.json.

The installer backs up server.cfg, adds the resource and ACE entries and generates its own bridge key. Check **Online** and **Bridge connected**. No bridge file needs downloading.

## Staff and settings

- **F11** opens staff tools. **Tab** switches to the full panel. New installs grant group.admin the permissions in runtime/permissions.cfg. Review them before launch.
- In the owner web panel use **Staff** to create a group, enable **Open staff menu**, select permissions and assign an online player. Group permissions replace BM Console ACE grants until unassigned. Enable **Read console** for logs and **Run console commands** for the command field.
- Custom paths or remote HTTPS? Run **`node start.mjs setup`** before first start. To reset an account, stop the manager and run **`node start.mjs account`**.
- Existing installation? Back up, stop the game and use **Settings → Update console**. Restart the manager once using your usual launcher to generate **Start BM Console.bat**. Existing ACE grants stay unchanged. Older layouts use **`node service.mjs --start`**.
