// Site settings. Edit these values and refresh the page; no build step needed.
window.SITE_CONFIG = {
  // Your GitHub username. Public repos are loaded from this account.
  githubUser: "MrIncHQ",

  // Logo text. Shown as NAME + ".DEV" (the ".DEV" part is green).
  // Leave siteName empty ("") to use your GitHub username.
  siteName: "",
  siteSuffix: ".DEV",

  // Header and footer links. Leave a value empty ("") to hide that link.
  discordUrl: "",          // e.g. "https://discord.gg/abc123" ; empty = hide Discord links
  docsUrl: "",           // e.g. "https://github.com/MrIncHQ/docs" ; empty = hide Docs link

  // Which repo topics put a repo into which tab. A repo needs any one of the topics listed.
  topics: {
    fivem: ["fivem-script"],
    gta6: ["gta6-script"]
  },

  // Framework tags, checked in this order. The first one found on a repo is shown.
  frameworks: ["esx", "qbcore", "qbox", "standalone"],

  // How long GitHub API results are cached in the visitor's browser.
  cacheMinutes: 30
};
