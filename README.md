## VxAdmin for VI:MP

[Download VxAdmin.zip for Windows](https://github.com/BIGxMIGS/VxAdmin/releases/latest/download/VxAdmin.zip)

1. Extract **VxAdmin.zip** directly into Documents.
2. Open **VxAdmin → Start VxAdmin.bat** and pick your language.
3. Choose **1** for a new server, **2** for multiple servers or **3** to use an existing Windows VI:MP server.
4. Follow the prompts, save your owner login and keep the launcher open. Use the same BAT every time.

### What’s included

- Closing the launcher releases its panel and bridge sockets. Use **/exit** for a planned shutdown.
- Automatic VI:MP setup with public listing options and Windows Firewall prompts.
- Server console, player management, moderation, reports, staff roles and resource updates.
- Personal staff language settings and setup guides in nine languages.
- HTTPS fingerprint checks with **/verify** in the launcher. Read the included guide before accepting a certificate warning.

### Already have a VI:MP server?

Stop it first. In a fresh VxAdmin folder, choose **3** and paste the folder containing `vimp-server.exe` or its `server\resources` folder. Check the paths before confirming. VxAdmin backs up `server.cfg` in `VxAdmin Files\private` and appends its bridge settings. It keeps your game port, resources and listing. Only the panel requests a firewall rule for HTTPS on TCP 40120.

Use **Start VxAdmin.bat** from now on. Custom arguments from other launchers are not imported. Assign staff access through the panel. Existing VxAdmin installations should use the built-in updater.

### New in v0.3.2

- F11 Vehicle Menu and Weapons Menu with separate staff permissions.
- Easy Setup, weather, vehicle categories and staff controls in nine languages.
- Less redrawing in the F11 menu.

### Already running VxConsole?

This is a fresh installation. Keep your existing server and backups separate. The old standalone updater cannot migrate your installation. Multi-server mode includes its own verified VxConsole component.

Use **VxAdmin.zip** under Assets. GitHub’s source archives are for developers.
