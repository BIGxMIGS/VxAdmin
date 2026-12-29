# Shared VxAdmin distribution

The two 0.1.0 installers use the latest stable release of BIGxMIGS/VxAdmin. Both expect a tag such as `v0.4.3` with an asset named `VxAdmin-v0.4.3.zip` and a GitHub SHA-256 digest. Drafts and prereleases are skipped by the latest release endpoint. Stage all assets in a draft before publishing.

Players download **one installer**. The shared package is downloaded on first use. Windows caches it under VxAdmin Files/private. Debian installs the files described by its manifest. Keep the original launcher and installation folder. Existing Windows 0.4.2 users need a one-time manual launcher replacement after stopping their games and backing up the folder.

The common ZIP supplies the manager web UI, game resource, panel UI, shared .NET worker, permissions and Linux UI adapter. Native setup, firewall, host controls and update orchestration remain platform-specific. Changes to those parts require a new installer version. Reuse the existing installer assets for ordinary UI, resource and worker updates.

## Maintainer build

On Windows use Python 3, Node.js and the .NET Framework compiler. From this folder run

```
python ../desktop/build.py
python buildfleet.py
python packagefleet.py 0.4.4
python winpack.py
python batpreview/build.py
```

The first step generates sources and web assets. Distribute only the Windows BAT, Debian and versioned shared ZIPs in shared/dist. Skip the Windows EXE installer ZIP. Never publish the intermediate desktop EXE or fixture.zip. Check that the version argument matches the tag. The installer version is independent of the package version.

For the 0.4.2 to 0.4.3 regression fixture run packagefleet.py 0.4.2, then verifyshared.py and wintrial.py. The full Windows browser suite also requires Playwright, Edge and the historical BAT archive in the external test workspace. Run tests in an isolated folder with no live servers.
