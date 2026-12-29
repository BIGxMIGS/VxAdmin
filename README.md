# VxAdmin for VI:MP

Manage VI:MP servers on Windows or Debian with a browser panel, an F11 staff menu and optional Server Manager.

## Which file should I download?

On Windows, save **Start-VxAdmin.bat** in its own VxAdmin folder and double-click it. The BAT downloads the Windows .NET application once. No Start.ps1 is required. The manual ZIP is for computers without curl or tar.

| Server computer | Download | Start with |
| --- | --- | --- |
| Windows PC or Windows Server | [Start-VxAdmin.bat](https://github.com/BIGxMIGS/VxAdmin/releases/download/v0.4.4/Start-VxAdmin.bat) or [manual ZIP v0.1.1](https://github.com/BIGxMIGS/VxAdmin/releases/download/v0.4.4/VxAdmin-Windows-BAT-v0.1.1.zip) | `Start-VxAdmin.bat` (ZIP users open `Start VxAdmin.bat`) |
| Debian 12 x64 (Linux preview) | [Debian Installer v0.1.0](https://github.com/BIGxMIGS/VxAdmin/releases/download/v0.4.4/VxAdmin-Debian-Installer-v0.1.0.zip) | `Start VxAdmin.sh` |

Both installers download and verify **VxAdmin v0.4.4** from GitHub on first launch and reuse the installed files afterwards. The installer has its own version. Skip the shared `VxAdmin-v0.4.4.zip` and GitHub's source archives.

## Upgrading an existing Windows v0.4.x installation

1. Stop all games, close VxAdmin and back up your installation and linked servers.
2. Extract the manual Windows ZIP v0.1.1 separately. Copy **Start VxAdmin.bat**, **READ ME.txt** and **LICENSE.md** into your existing VxAdmin folder.
3. Copy the **Launcher** subfolder from the extracted **VxAdmin Files** into your existing **VxAdmin Files** folder. Keep your servers and private data in place.
4. Run **Start VxAdmin.bat** with the same Windows account. Retire the old EXE shortcut. If prompted to create a new server, close setup and check the folder location.
5. Check for panel updates and confirm v0.4.4 before starting games. A panel update alone does not switch launchers.

## Manual Windows ZIP installation

1. Extract the installer to a private, writable folder such as `Documents\VxAdmin` or `C:\VxAdmin`.
2. Open **Start VxAdmin.bat**, pick your language and choose a setup below.
3. Copy the owner password from the launcher and sign in on the host PC. Keep the BAT window and app open while the server runs. Use the same shortcut next time.

## New Debian installation

1. Extract the installer into your home folder so the launcher is at `~/VxAdmin/Start VxAdmin.sh`.
2. Open a terminal as a regular user and run

```sh
cd ~/VxAdmin
sh "Start VxAdmin.sh"
```

3. Approve missing packages and follow the prompts. Public games use an available TCP/UDP port. Check any separate router or VPS firewall.
4. Open the local address printed in the terminal. Copy the login from the indicated `first-login.txt` before signing in. Keep the terminal open. Type `/exit` to stop.

On a Debian VPS, use SSH forwarding to reach the private owner panel. The [installation guide](https://github.com/BIGxMIGS/VxAdmin/blob/main/INSTALLATION.md#debian-vps-access) shows how. Staff can use F11 in game.

## Setup choices

| Choice | When to use it |
| --- | --- |
| Single server | Start with one game and open its panel directly. Add Server Manager later in Settings. |
| Multiple servers | Manage several games with individual channels, ports and staff roles. |
| Existing server | Connect a stopped VI:MP installation where it already lives. |
| Upgrade VxAdmin (Windows only) | Move a supported BAT installation to the desktop launcher. Follow the backup steps below first. |

## Moving from the v0.3.x BAT launcher

For stock Windows v0.3.10 through v0.3.15, stop all games and close the BAT. Back up the entire installation and any externally linked games. **Extract into a new folder** and choose **Upgrade VxAdmin**. Select the old launcher and review paths before confirming. The upgrade archives the BAT. Keep the original backup. For modified builds, test a copy with isolated game paths before switching.

The owner panel and Server Manager now stay on the host. Old public owner links no longer work. Staff web access starts off. Enable it separately for each game that needs it. In-game F11 permissions still apply.

## Updating

Stop all managed games. Check for updates in Start VxAdmin, Server Manager or the local owner panel. One VxAdmin update covers the shared panel, manager interface and enabled game resources. Keep your installer unless the release notes call for a new one. VI:MP Stable and Beta are selected per game. Keep your backups.

[Setup, ports and recovery](INSTALLATION.md) · [Release notes](https://github.com/BIGxMIGS/VxAdmin/releases/latest)

## Compatibility

| Environment | Support |
| --- | --- |
| 64-bit Windows desktop or Windows Server, including a Windows VPS | Desktop launcher with .NET Framework 4.8 and Windows PowerShell. No separate Node.js or Java installation. |
| New or existing VI:MP Windows servers | Single and multi-server setups. Each server has its own staff access, game build and resource folder. |
| Remote staff on Windows | Use a modern browser over HTTPS. The in-game menu needs a connected VI:MP client and staff permissions. |
| Debian 12 x64 | Linux preview with a local owner panel and in-game staff access. |
| macOS and third-party hosting panels | No native installer. |

## In-game controls

**F11** opens or closes the menu by default. **Esc** closes the entire panel, including open dialogs. VxAdmin blocks pause while open on clients supporting VI:MP pause controls.

| Xbox control | Action |
| --- | --- |
| LB + D-pad Left | Open the mini menu |
| LB + D-pad Down | Open the full console |
| LB + D-pad Up | Toggle noclip |
| D-pad | Navigate. Left and Right cycle teleport destinations on the Teleport row. |
| A / B | Select / go back |
| Left stick / right stick | Move / aim during noclip on foot or as the driver |

Staff permissions still apply. Controller support needs a VI:MP client with `GetGamepadButtons` and `GetGamepadAxes`. Older clients can use the keyboard. Text entry still needs a keyboard.

**Resources** shows **Commands** only when the local scan finds a command. Dynamically registered commands may be missed. Refresh to rescan after editing a script.

## What you can manage

- View the console, schedule restarts, send announcements and control time and weather.
- Search online and offline players, review notes, handle reports and manage moderation.
- Assign staff roles, link web accounts and configure Discord whitelist rules.
- Browse [approved resources](RESOURCE_LIBRARY.md), review local edits and update scripts.
- Edit server.cfg and verify or repair the official VI:MP package.

## Server updates and CFG options

VI:MP server files come from the [Stable](https://updates.vimp.app/v1/latest/stable) or [Beta](https://updates.vimp.app/v1/latest/beta) feed. VxAdmin and linked GitHub resources keep their own update sources.

Open **Server.cfg → VI:MP options** to see settings for the installed build. Existing servers can download a matching server archive on first use. The editor caches the official example separately and leaves your configuration alone. **New in recent releases** compares up to three previous known stable builds. If an archive is unavailable, the comparison may cover fewer releases. A local example can still be used for suggestions, with its version marked unverified.

## Building from source

See the [shared build guide](shared/README.md) for the installers and shared VxAdmin package.

## Contribute

Anyone can [open a pull request](https://github.com/BIGxMIGS/VxAdmin/compare) for a fix, feature, translation or compatibility improvement. See [CONTRIBUTING.md](CONTRIBUTING.md) for the steps and what to test.

## Licence

The [VxAdmin Community Licence](LICENSE.md) allows private edits and use on monetised servers. Keep the author credit and licence. Share the official download link. Redistribution requires permission, with an exception for GitHub forks used to submit pull requests.

## Support development

VxAdmin is free to use. If you’d like to support continued development, you can donate through PayPal. Thank you for helping keep the project going.

[![Donate with PayPal](https://www.paypalobjects.com/en_US/i/btn/btn_donateCC_LG.gif)](https://www.paypal.com/donate/?hosted_button_id=T3364ASND6CKJ)

Made by **BIG MIGS** · [Official repository](https://github.com/BIGxMIGS/VxAdmin)
