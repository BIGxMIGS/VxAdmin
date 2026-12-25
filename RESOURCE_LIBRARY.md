# Resource library

Open **Resources → Install resources** in the selected server’s web panel. **More** shows the publisher’s README. Check its setup steps, dependencies and database requirements before installing. An installed badge means VxAdmin found the folder, even if the script is stopped.

**Install** creates a new folder. By default it adds an ensure line to server.cfg after backing it up. Tick **Start now if online** to request an immediate start. No automatic database migrations, external installers or server restarts are performed. Use **Easy Setup** to change recognised simple settings, then restart that resource. Check the original files for advanced settings.

Only grant **Install approved resources** to trusted staff. It permits installation of official VI:MP packages and the latest releases of approved GitHub projects. Starting immediately also needs resource controls. Community packages, manual GitHub imports, ZIP uploads and Easy Setup require a web owner. Scripts can run arbitrary server code. Approval of a repository does not verify every future release.

## Adding a GitHub pick

Edit [library.json](library.json) on the main branch of BIGxMIGS/VxAdmin. Copy one object and change the folder name, repository, title, description in summary and optional raw.githubusercontent.com cover URL. Use a unique name. For a nested script add a relative folder such as `resources/example`. List required resource names in a `dependencies` array. Use a public repository whose latest stable release contains runnable source and a manifest. Test the release on a separate server first.

VxAdmin reads the list when the library opens and caches it for five minutes. Refresh can check again after 30 seconds. If the list cannot be downloaded, the bundled pick is shown. VI:MP official and community listings come directly from resources.vimp.app.

GitHub and VI:MP installs link automatically to their source. For a single-resource ZIP up to 25 MB, supply an optional GitHub repository or use **+Updater** afterwards. Review local differences before updating.
