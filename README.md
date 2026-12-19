# VS Code, with a colour for each folder of the workspace

<!-- modjolt:generated start -->
<img src="images/modjolt-mark.png" alt="ModJolt" width="160">

**Official [ModJolt](https://github.com/modjolt/modjolt) mod.** ModJolt: you describe the feature you want in an app, Claude Code builds it, and ModJolt keeps it working when the app updates. Not endorsed by Microsoft or the VS Code project.

![VS Code with a workspace of two folders: in the Explorer, api and its files are tinted blue and web and its files green, each folder row with an edge in its colour; the server.ts tab is tinted blue and the app.tsx tab green](images/workspace-folder-colors.png)

In a [VS Code](https://github.com/microsoft/vscode) **1.151.0** workspace of several folders, every folder and every tab looks the same. One setting gives each folder a colour, in the Explorer and on the tabs of its files:

```json
"workbench.workspaceFolderColors": { "api": "#3b82f6", "web": "#22c55e" }
```

[161 people asked for this](https://github.com/microsoft/vscode/issues/31308), in a request open since July 2017 (counted on 2026-12-19).

**Get it.** Code - OSS 1.151.0 with this mod, next to your VS Code (your settings and extensions are not touched). On Linux x64:

```bash
curl -fsSL https://github.com/modjolt/vscode-workspace-folder-colors/releases/download/v1/code-oss-workspace-folder-colors-linux-x64.tar.gz | tar xz && ./VSCode-linux-x64/code-oss
```

[All downloads](https://github.com/modjolt/vscode-workspace-folder-colors/releases/latest): Linux x64, macOS (Intel; on Apple silicon it runs through Rosetta 2) and Windows x64. It is Code - OSS, not Microsoft's build: no Microsoft branding, telemetry or extension marketplace.

**Asked for in** [vscode #31308](https://github.com/microsoft/vscode/issues/31308).

## Install

**Runs on macOS.** Its checks need a browser, so they do not run on a Mac: ModJolt adds the mod and marks it NOT CHECKED ON THIS MAC. Not tried on Linux yet.

**1.** Once, in Claude Code:

```text
/plugin install modjolt --marketplace modjolt/modjolt
```

**2.** Paste:

```text
Give me microsoft/vscode with this exact mod: https://github.com/modjolt/vscode-workspace-folder-colors/tree/1ddac33e6cf072cdc9c4e4538f46fb9d0df553e9/workspace-folder-colors and nothing else. Use ModJolt from its Claude Code plugin; if ModJolt is not installed, stop and ask me to run /plugin install modjolt --marketplace modjolt/modjolt first. Use a fresh copy of the VS Code version the mod names. VS Code needs Node.js 24.22.3 and pnpm (corepack enable) on PATH before the install. After the install and before the import, run pnpm run build-fast once in that copy: it builds plain VS Code with VS Code's own command, outside ModJolt's isolation, and without it the import fails, because a first build writes files the isolation refuses. Then set the build command with modjolt config build 'mkdir -p .build/bin && corepack enable --install-directory .build/bin pnpm && PATH="$PWD/.build/bin:$PATH" node build/next/build-fast.ts'. Ask me to approve in a terminal where node -v prints v24.22.3. If the approval says the build folder could not be brought up to date, run pnpm run build-fast once more, with that Node.js, before the import. Show me what the mod changes and stop for my own approval before any third-party code runs. Then open the working app.
```

Nothing from the mod runs until you approve it in your own terminal. The link is pinned to commit `1ddac33e6cf072cdc9c4e4538f46fb9d0df553e9`.

## What it does and does not do

**The setting.** `workbench.workspaceFolderColors` maps the name of a workspace folder, as the Explorer shows it, to a hex colour such as `#3b82f6`.

**In the Explorer** the folder's row and the rows of all its files and subfolders get a light tint of the colour, and the folder's own row an edge in the full colour on its left.

**On the tabs** a tab of a file in that folder gets the same tint with a stripe of the colour along its bottom. The active tab gets the tint with its top edge in the colour.

**Live.** Changing a colour, adding one or removing the setting applies at once, without reloading.

**Limits.** Colours are hex values only. Folders are matched by name, so two folders with the same name share a colour. Files outside the workspace folders are not coloured. It colours the Explorer and the tabs above the editors, not the Open Editors list. It is a change to the source, so it works in a VS Code you build yourself (Code - OSS), not in the one downloaded from Microsoft. Code - OSS does not come set up for Microsoft's extension marketplace.

**Without ModJolt.** It is an ordinary patch. With Node.js 24.22.3 and pnpm:

```bash
git clone --depth 1 -b 1.151.0 https://github.com/microsoft/vscode.git vscode-workspace-folder-colors-app
cd vscode-workspace-folder-colors-app
curl -fsSL https://raw.githubusercontent.com/modjolt/vscode-workspace-folder-colors/main/workspace-folder-colors/patch.diff | git apply
pnpm install --frozen-lockfile
pnpm run build-fast
./scripts/code.sh
```

**Until now** the extensions shared in the request could colour file names, or tabs on Windows only, but not the rows of a folder: extensions cannot set the background of Explorer rows.

**Tests.** The checks start VS Code's own server and open a workspace of two folders, `api` and `web`, in Chrome, then read the background and edges the browser computes for Explorer rows and tabs. With the setting, the api folder and its files are tinted blue and web and its files green, and only the folder rows have the edge. Files opened from each folder with a double click get tabs tinted in their folder's colour with the stripe, and the active tab is tinted too, with its top edge in the colour. Changed while the window is open, api turns red at once while web stays green, and removing the setting takes the tint away. A guard checks that without the setting nothing is tinted. VS Code's type check and its linter (oxlint) pass, and the twelve other VS Code mods' checks still pass with this one.

**Create.** Ask Claude to extend this mod and keep these checks. That stays on your machine until you share it.

**Share.** A mod you publish is a community mod under your name. It is not an official ModJolt mod.

## Checks and the tested code

| | Application runtime | Check record |
|---|---|---|
| macOS | Native. Installed, built and the feature tried on a Mac, 2026-12-19, with ModJolt 0.4.0-rc.6. | Its checks need a browser and do not run on a Mac when you add the mod. They passed on the maintainers' Mac when the mod was saved, 2026-12-19. Code: VS Code 1.151.0, mod tree `1ddac33e6cf072cdc9c4e4538f46fb9d0df553e9`. Evidence: `workspace-folder-colors/images/workspace-folder-colors.png` in that tree. Checks: `explorer`, `tabs`, `live`, `active` and `stock`. |
| Linux | The app can run on Linux. | Not recorded. |

Checked with Node.js 24. Node.js 24.22.3 and pnpm. VS Code is large: about 5 GB on disk, and about 5 minutes to install and build on the Mac it was tested on. The download at the top needs neither Node.js nor ModJolt.

## Licence

Independent mod, not endorsed by Microsoft or the VS Code project; the code change follows VS Code's MIT licence ([UPSTREAM-LICENSE](workspace-folder-colors/UPSTREAM-LICENSE)); this repository's own files (checks, docs) are MIT ([LICENSE](LICENSE)).

Made with [ModJolt](https://github.com/modjolt/modjolt). Make the feature. Keep the change. Share the feature, not the fork.
<!-- modjolt:generated end -->
