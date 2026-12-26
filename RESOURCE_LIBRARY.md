# Resource library

Open **Resources → Find New Resources** in the selected server’s web panel. **More** shows the publisher’s README. Check its setup steps, dependencies and database requirements before installing. An installed badge means VxAdmin found the folder, even if the script is stopped.

**Install** creates a new folder. By default it adds an ensure line to server.cfg after backing it up. Tick **Start now if online** to request an immediate start. No automatic database migrations, external installers or server restarts are performed. Use **Easy Setup** to change recognised simple settings, then restart that resource. Check the original files for advanced settings.

Only grant **Install approved resources** to trusted staff. It permits installation of official VI:MP packages and the latest releases of approved GitHub projects. Starting immediately also needs resource controls. Community packages, manual GitHub imports, ZIP uploads require a web owner. Delegate **Edit resource settings** separately for Easy Setup. Give link and update access only to trusted developers. The local folder shortcut requires local web access and the folder permission. Scripts can run arbitrary server code. Approval of a repository does not verify every future release.

## Adding a GitHub pick

Edit [library.json](library.json) on the main branch of BIGxMIGS/VxAdmin. Copy one object and change the folder name, repository, title, description in summary and optional raw.githubusercontent.com cover URL. Use a unique name. For a nested script add a relative folder such as `resources/example`. List required resource names in a `dependencies` array. Use a public repository whose latest stable release contains runnable source and a manifest. Test the release on a separate server first.

VxAdmin reads the list when the library opens and caches it for five minutes. The library's Refresh button can check again after one minute. If the list cannot be downloaded, the bundled pick is shown. VI:MP official and community listings come directly from resources.vimp.app.

## Checking installed scripts

**Resources → Refresh** rescans local files and uses no GitHub requests. Allow five seconds between clicks. VxAdmin checks for new resource releases at startup and every five minutes when idle. Checks rotate through batches of up to 24 distinct GitHub repositories per server. Large lists can take several rounds. These checks do not install updates.

Servers managed by one VxAdmin installation share cached public responses and a rolling budget of **48 GitHub API requests per hour**. Background resource scans can use up to three API requests per five minutes. A public release page or a cached result often avoids an API request entirely. The repository list counter counts API pages, while downloading `library.json` uses the separate raw file service.

The quota bar shows the last known allowance for the public IP, local reset or pause time, and this installation's usage. Other applications and separate installations can also use that IP's allowance. VxAdmin pauses API requests when GitHub reports five or fewer left. After a reset, the next API response supplies the new count.

GitHub and VI:MP installs link automatically to their source. For a single-resource ZIP up to 25 MB, supply an optional GitHub repository or use **Add Link** afterwards. Review local differences before updating.

## Easy Setup for script authors

Use a config.lua, config.cfg, settings.ini, config.js or settings.json file in the script root or a config folder. Keep each simple value on one line. Place up to four short comment lines immediately above the setting to show a **Description** in Easy Setup.

~~~ini
# Maximum number of vehicles each player can store.
GarageLimit = 5
~~~

Use # for supported CFG or INI files, -- for Lua and // for JavaScript. Keep JSON valid and comment-free. Booleans, simple numbers and selected short strings such as Language or Theme are supported. Keep secrets in separate server-only files. Sensitive settings, complex expressions and comments containing links or assignments can be skipped. The scan reads up to 20 files of at most 1 MB each and shows up to 250 fields. Test a save on a spare server before publishing.
