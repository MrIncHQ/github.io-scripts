# Script showcase site

A static site that lists my FiveM and GTA 6 server scripts, pulled live from my public GitHub repos. Plain HTML, CSS and JavaScript: no build step, no dependencies.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page layout |
| `styles.css` | "Los Santos dark" theme and mobile layout |
| `app.js` | Loads repos from the GitHub API, caches them, renders the cards |
| `config.js` | **Edit this.** GitHub username, logo text, Discord and Docs links, cache time |
| `og-image.png` | The picture shown when the site's link is shared on Discord, X, etc. |
| `favicon.svg` | Browser tab icon |

## Adding a script to the site

The site shows a public, non-fork repo when it has one of these topics:

| Topic | Shows in |
| --- | --- |
| `fivem-script` | FIVEM tab |
| `gta6-script` | GTA 6 tab |

These lists are in `topics` in `config.js`, if you want to add or change topic names.

A repo can have both and will show in both tabs. Repos with neither topic are ignored.

To add topics:

1. Open the repo on GitHub.
2. On the right of the repo's main page, click the gear icon next to **About**.
3. Under **Topics**, type `fivem-script` (or `gta6-script`) and press Enter. Watch the suggestions list: if one is highlighted, Enter can add the suggestion (such as `fivem-scripts-hub`) instead of what you typed. Check the topic that appears, and if it's wrong, click its x and try again.
4. Add a framework topic too, so the card gets a tag: `esx`, `qbcore`, `qbox` or `standalone`. If there are several, the first in that order is shown.
5. Fill in the **Description** field. It appears on the card and is searched by the search box.
6. Click **Save changes**.

**Download button:** publish a release on the repo (Releases, then *Draft a new release*, with a tag like `v1.0.0`). The card shows "Download v1.0.0" for the newest release. Pre-releases and drafts are skipped.

- If you attach a `.zip` to the release, the button downloads that file directly. This is the best option: zip the resource folder with the name it should have on a server.
- Without an attached file, the button opens the release page instead.
- The card also shows the total downloads of attached files across all releases. GitHub doesn't count downloads of its automatic "Source code" zips, so those aren't included.

**Card image:** put a `preview.png` in the root of the repo's default branch. A 1200 x 600 image (2:1) fits best, such as a screenshot of the UI in game. Without one, the card shows a dark tile with the script's name.

**When will it show up?** Results are cached in each visitor's browser for 30 minutes (change `cacheMinutes` in `config.js`). To see a change right away, open the site in a private window, or clear site data for the page.

## Turning on GitHub Pages

This site lives in the repo [MrIncHQ/github.io-scripts](https://github.com/MrIncHQ/github.io-scripts) and is served at **https://mrinchq.github.io/github.io-scripts/**.

Don't put it in `MrIncHQ.github.io`: that repo is the Ghost DVR site at `https://mrinchq.github.io/`, and pushing these files there would replace it.

1. Push these files to the root of the `main` branch of `github.io-scripts`.
2. On GitHub, open the repo's **Settings**, then **Pages**.
3. Under **Build and deployment**, set **Source** to *Deploy from a branch*, choose `main` and `/ (root)`, and click **Save**.
4. Wait a minute or two. The URL appears at the top of the Pages settings.

After that, every push to `main` updates the live site within a minute or two:

```sh
git add .
git commit -m "Describe the change"
git push
```

The empty `.nojekyll` file tells GitHub Pages to serve the files as they are without running Jekyll.

## Changing settings

Open `config.js` and edit the values: `githubUser`, `siteName` (logo text; leave empty to use your GitHub username), `discordUrl`, `docsUrl` (leave empty to hide the Docs link), and `cacheMinutes`. Commit and push; Pages redeploys automatically.

**Link previews:** Discord and other sites don't run JavaScript, so the preview tags at the top of `index.html` can't read `config.js`. They point at `https://mrinchq.github.io/github.io-scripts/`. If the site moves (another repo name, or a custom domain), update the `og:url` and `og:image` lines to match. Discord caches previews, so a change can take a while to appear there.

## Testing locally

Open `index.html` directly in a browser, or run a small local server from this folder:

```sh
python -m http.server 8000
# or, if you have Node.js but not Python:
npx serve -l 8000
```

then visit http://localhost:8000.

## Notes

- The GitHub API allows 60 unauthenticated requests per hour per visitor IP. The site makes one request for the repo list plus one per listed repo for its releases, then caches everything. If GitHub can't be reached, the page shows the last cached data if there is any, otherwise a message linking to the GitHub profile.
- Only the first 100 repos on the account are checked.
