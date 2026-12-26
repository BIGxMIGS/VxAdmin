# VxAdmin for VI:MP

Run a VI:MP server from a Windows PC or VPS. VxAdmin includes a browser panel, an F11 staff menu and an optional manager for multiple servers.

**[Download VxAdmin.zip](https://github.com/BIGxMIGS/VxAdmin/releases/latest/download/VxAdmin.zip)** · [Release notes](https://github.com/BIGxMIGS/VxAdmin/releases/latest) · [Setup in nine languages](VxAdmin/README.md)

## Updating

Use **Settings → Software updates → VxAdmin** with all managed games stopped. Restart the launcher after updating.

If an older updater reports local changes on an untouched older resource, back up the installation, stop all games and close VxAdmin. Extract the **contents** of the release's VxAdmin folder beside your existing launcher. Merge the program files and preserve your private and server folders. On startup v0.3.11 recognises stock v0.3.4–v0.3.10 resources, backs them up and synchronises enabled paired copies. Review any custom files separately.

## Installation

1. Download **VxAdmin.zip** under Assets. GitHub’s source archives are for developers.
2. Extract into Documents outside cloud sync. Open `Documents\VxAdmin\Start VxAdmin.bat`.
3. Pick your language, then choose a setup below. Follow the prompts to confirm the server address and Windows Firewall rules.
4. Save the generated owner login in a password manager before signing in. If Notepad doesn’t open, check `VxAdmin Files\private\first-login.txt`. The file is removed after the owner signs in.
5. Wait for **Online** and connect in VI:MP using the game port shown. Keep the launcher open. Type `/exit` to shut down and run the same BAT next time.

| Setup | What to do |
| --- | --- |
| **1 · Single server** | Enter a server name and choose whether to list it publicly. The panel opens directly. |
| **2 · Multiple servers** | In VxServer Manager, choose **New server**. Use **Server panel** to manage each one. |
| **3 · Existing server** | Back up and stop VI:MP first. Choose a layout and paste the folder containing `vimp-server.exe` or its `server\resources` folder. Check the paths before confirming. |

[Full installation guide](INSTALLATION.md) · [Staff access and HTTPS](INSTALLATION.md#staff-access-and-https) · [Updating](INSTALLATION.md#updating)

## Compatibility

| Environment | Support |
| --- | --- |
| 64-bit Windows desktop or Windows Server, including a Windows VPS | Included BAT installer with Windows PowerShell and .NET Framework. No separate Node.js or Java installation. |
| New or existing VI:MP Windows servers | Single and multi-server setups. Each server has its own staff access, game build and resource folder. |
| Remote staff | Use a modern browser over HTTPS. The in-game menu needs a connected VI:MP client and staff permissions. |
| Linux, macOS and third-party hosting panels | No native installer in this Windows release. |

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

## Contribute

Anyone can [open a pull request](https://github.com/BIGxMIGS/VxAdmin/compare) for a fix, feature, translation or compatibility improvement. See [CONTRIBUTING.md](CONTRIBUTING.md) for the steps and what to test.

## Licence

The [VxAdmin Community Licence](LICENSE.md) allows private edits and use on monetised servers. Keep the author credit and licence. Share the official download link. Redistribution requires permission, with an exception for GitHub forks used to submit pull requests.

## Support development

VxAdmin is free to use. If you’d like to support continued development, you can donate through PayPal. Thank you for helping keep the project going.

[![Donate with PayPal](https://www.paypalobjects.com/en_US/i/btn/btn_donateCC_LG.gif)](https://www.paypal.com/donate/?hosted_button_id=T3364ASND6CKJ)

Made by **BIG MIGS** · [Official repository](https://github.com/BIGxMIGS/VxAdmin)
