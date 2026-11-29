# GitHub publication — PaKu211/jianghu-engine

**Creation status on 23 Nov 2026: NOT CREATED.** The connected GitHub identity is `PaKu211`, but the connector available in this session has write-file permissions only for existing repositories; it has no create-repository action. Browser GitHub was not signed in. Remote Desktop Commander device was offline. No external repo was changed.

## Recommended repository setup

- Owner: `PaKu211`
- Name: `jianghu-engine`
- Visibility: **Private** while alpha and while the author-provided world JSON and spoiler content are present.
- Initialize with README: **No** (project already includes README and a local Git commit).
- License: **None yet** — explicit decision required before distributing the user-supplied world source publicly.

Open `https://github.com/new` while signed in; choose the settings above and press **Create repository**. Then from the locally extracted *source ZIP*:

```sh
cd jianghu-engine
git init -b main
git add .
git commit -m "Initial Jianghu Engine alpha with offline RPG kernel and lorebooks"
git remote add origin https://github.com/PaKu211/jianghu-engine.git
git push -u origin main
```

If you preserve the Git metadata from a direct local checkout, skip `git init` and first commit. Authentication must be through a GitHub-authorized method; never paste an access token into this chat or a source file.

Once the repository exists and grants connector write access, files can also be uploaded through the GitHub connector and reviewed there. Do not publish the PRIVATE lorebook or full `New World.json` to a public repo without authorization/rights review.
