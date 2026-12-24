# VxConsole 0.2.5 for Windows

[Owner login recovery](#find-or-reset-the-owner-password) · [Remote access](#remote-access)

## Upgrading from BM Console?

Keep your current manager and private folder. Back up, stop VI:MP from the panel and use **Settings → Check now → Update console**. Close the manager after installation. Copy only **Start VxConsole.bat** from the new ZIP beside your existing launcher and use it from now on. The old folder, resource name, ACE permissions and custom config stay in place. Do not install a second resource. The compatibility ZIP is for the old updater only.

## 1. Install and start

On a VPS, sign in with Remote Desktop first. Use Windows PowerShell 5.1 and .NET Framework 4.8. No Node.js installation is needed.

1. Stop VI:MP and back up your server folder.
2. Extract the release ZIP. Place both items beside the server program.

```text
VI-MP server folder
├── vimp-server.exe
├── Start VxConsole.bat
├── VxConsole Files
└── server
    ├── server.cfg
    └── resources
```

3. Double-click **Start VxConsole.bat**. It starts the panel and VI:MP. Keep the window open and use this BAT every time. Leave the original launcher closed.
4. Choose who can open the panel. Setup remembers your choice.

| Choose | Who can connect | Address |
| --- | --- | --- |
| **Enter** or **1** | This computer only | http://127.0.0.1:40120 |
| **2** | Staff with logins. Anyone who can reach the server can see the sign-in page. | Printed HTTPS link |
| **3** | Host and listed IPv4 addresses only. Login required. | Printed HTTPS link |

For **2** or **3**, follow [Remote access](#remote-access) before signing in. HTTPS replaces the local HTTP address, including on the VPS.

## 2. Sign in

1. Open `VxConsole Files\private\first-login.txt` on the server. No one needs to join the game.
2. Save the unique username and password privately. **The file disappears after the first owner login.**
3. Use the address printed in the VxConsole window. Type `/panel` there to reopen it.
4. Check **Online** and **Resources → VxConsole → Started**. Use **Restart server** to restart VI:MP while the panel stays open.

## 3. Give staff access

**Web panel** — As owner, open **Staff → Grant access**. Enter a username, choose a role and click **Create login**. Use **Copy login** and send it privately. The password appears once. Use **Copy staff URL** for the HTTPS link.

- **Viewer** sees status and players.
- **Moderator** can also message, warn, kick and announce.
- **Operator** can also manage bans, resources, server power and schedules, and read logs and audit history.

**Change role** and **Revoke** sign that user out. If a save loses connection, check Staff before repeating it. If a login exists but you missed its password, revoke it and grant access again.

**In-game menu** — Join VI:MP. In the owner's web panel, select **Staff → + Group**, enable **Open staff menu**, select the tools needed and save. Choose **Assign player**, then the connected player and group. Press **F11** in game and **Tab** for the full panel. Web logins are separate.

## Find or reset the owner password

**Open PowerShell** on the server. In File Explorer, open the folder containing the BAT, type `powershell` in the address bar and press **Enter**.

### View the encrypted desktop backup

Run this with the v0.2.5 BAT under the same Windows account that started VxConsole. The server can stay running.

```powershell
& '.\Start VxConsole.bat' login
```

Close the terminal afterwards. Each owner has an encrypted **VxConsole Login - … .txt** on the server desktop. Setup, password resets and successful owner sign-ins refresh it. After upgrading, sign in with your password once. An existing browser session cannot create the backup.

Anyone using that Windows account can retrieve the login. Keep desktop copies private and remove obsolete backups. Staff passwords are excluded. Never share the owner login, `private` folder or `bridge.json`.

### No backup or older launcher

1. Stop VI:MP, close VxConsole and back up the `private` folder securely.
2. In PowerShell, run the following command.

```powershell
& '.\Start VxConsole.bat' account
```

3. With v0.2.5 and an older BAT, enter **?** at **Account name** to check the backup. If none exists, run the command again.
4. To reset, enter the **exact existing owner name** shown, then enter **owner** for the role. A different name creates another account.
5. Save the new password, close PowerShell and double-click the BAT.

Still on v0.2.3? Use your original BAT and folder names. Run this in PowerShell to find the owner name before step 2.

```powershell
(Get-Content '.\BM Console Files\private\config.json' -Raw | ConvertFrom-Json).accounts | Where-Object role -eq 'owner' | Select-Object -ExpandProperty name
```

## Remote access

1. Choose **2** for staff logins or **3** to restrict staff IPs. Enter the VPS public IPv4 address or domain, or the server's LAN address for the same network. Omit `https://`, ports and paths.
2. Confirm with **Y** and approve the Windows Firewall prompt. Option 2 allows any source on TCP **40120**. Check your VPS firewall or router separately. For LAN only, leave port forwarding off. Keep bridge port **40121** private.
3. If setup uses a trusted certificate, open the printed HTTPS link. If it generates one, privately share only `VxConsole Files\Staff HTTPS.cer`. On each Windows device, open PowerShell in the certificate folder and run this check.

```powershell
Get-FileHash '.\Staff HTTPS.cer' -Algorithm SHA256
```

4. Compare the result with the server window through a separate trusted channel. **Stop if they differ.** If they match, double-click the certificate and select **Install Certificate → Current User → Place all certificates in the following store → Trusted Root Certification Authorities → Finish**. This changes trust for that Windows user. Never bypass a browser warning.
5. Open the exact HTTPS link. Staff can sign in without joining VI:MP. Updates run on the server listed under **Settings → Server folders**.

To change access, renew a certificate within 30 days of expiry or change the address, stop VI:MP and close VxConsole. Run the command below, choose an option and restart the BAT. Option **1** returns to local access. Approve Windows rule removal and remove any provider or router rules separately.

```powershell
& '.\Start VxConsole.bat' setup
```

<details>
<summary>Optional server-wide ACE admin</summary>


First setup backs up `server.cfg`, installs the resource, pairs the bridge and adds missing startup and permission entries. It does not choose an admin. Assigned groups replace VxConsole ACE grants until removed. Other scripts keep their ACE permissions.

For a trusted server-wide admin, join the game and use **Players → Copy ACE ID** in the owner panel. Replace the entire middle value below with the copied ID in `server\server.cfg`. Add the line once, save and restart when players can disconnect. Other scripts may also grant admin rights.

```cfg
add_principal identifier.license:YOUR_LICENSE_HERE group.admin
```

</details>

<details>
<summary>Updating older installations</summary>


Back up first. Use **Settings → Check now → Update console** when the release is available. Close the manager after installation and start the BAT again.

- **0.2.0 or 0.2.1** — First stop VI:MP and close VxConsole. Extract [the repair ZIP](https://github.com/BIGxMIGS/VxConsole/releases/download/v0.2.2/bm_console-updater-repair.zip) beside the BAT. Run **Repair BM Console.bat** with **Updater.fix** beside it. Open the panel and update as above.
- **0.1.x** — Keep the legacy runtime and backups. See the [archived 0.2.4 migration files](https://github.com/BIGxMIGS/VxConsole/tree/v0.2.4) before upgrading. The legacy Node.js installer is no longer shipped.

</details>
