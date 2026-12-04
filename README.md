# Group Sites gallery (static)

A GitHub Pages version of the n8n **Group Sites Gallery** workflow
([`../n8n/group-sites-gallery.json`](https://github.com/um-lrc/agentic-website-builder-n8n/blob/main/n8n/group-sites-gallery.json)). It has
the same page: a grid of live, shrunken previews of every group's site and a
full-screen slideshow. The difference is that the site list comes from a
static `sites.json` committed with the page, so nobody has to run anything to
keep it up.

| File | What it is |
| --- | --- |
| `index.html` | The gallery page. It loads `sites.json` from the same folder. |
| `sites.json` | The list of sites. Generate it with the script below rather than editing it by hand. |
| `csv-to-sites.mjs` | Turns a CSV of groups into `sites.json` (Node 18+, no dependencies). |
| `screenshots/`, `capture-screenshot.mjs` | Saved screenshots for sites that can't be shown live, and a script to take them. See below. |
| `.github/workflows/sync-forks.yml`, `.github/forks-to-sync.txt` | Keep org copies of student-owned sites in sync. See below. |

## Updating the site list

1. Export the Groups registry sheet as CSV (**File → Download → CSV**). A
   smaller CSV works too, as long as it has a `group_name` (or `name`) column
   and a `site_url` (or `url`) column, or `repo_owner` + `repo_name` to build
   the URL from.
2. Run:

   ```bash
   node csv-to-sites.mjs path/to/groups.csv
   ```

   The script prints how many sites it wrote and lists any rows it skipped.
3. Commit and push `sites.json`. Pages republishes within a minute or two.

Only each group's name, URL, status and visibility end up in `sites.json`.
Doc IDs, notes and other registry columns are dropped, because a public Pages
site exposes everything in its repo.

## Publishing on GitHub Pages

1. Create a repo in the org (for example `group-sites-gallery`) and push the
   three files above to the root of its `main` branch.
2. Go to **Settings → Pages**, set **Source** to **Deploy from a branch**, and
   pick `main` / `/ (root)`.
3. The gallery is then at `https://<org>.github.io/<repo>/`.

To preview it locally first, serve the folder (opening `index.html` straight
from disk won't work, because browsers block `fetch` on `file://` URLs):

```bash
python3 -m http.server 8000
```

then open <http://localhost:8000>.

## Behaviour notes

- **Restricted sites:** a `private` or `internal` site needs a GitHub sign-in,
  which GitHub won't show inside another page. Those sites get a placeholder
  tile with an **Open** link and are skipped in the slideshow.
- **Sites that refuse framing:** Claude Artifacts (`claude.ai`) and Google
  Sites (`sites.google.com`) won't let other pages show them. For those, the
  gallery shows a saved screenshot, `screenshots/<group_id>.jpg`, in the tile
  and the slideshow, labelled with the host and linking to the live site. A
  site with no screenshot gets a text placeholder and is skipped in the
  slideshow. `csv-to-sites.mjs` marks these sites and picks up their
  screenshots automatically; add other hosts to `NO_EMBED_HOSTS` in that
  script. Any other site that refuses framing shows a blank tile. Ordinary
  `*.github.io` Pages sites allow it.

  Screenshots don't update on their own. To retake one:

  ```bash
  node capture-screenshot.mjs <site url> screenshots/<group_id>.jpg
  ```

  Then check the image and commit it. claude.ai shows headless Chrome a
  "verify you are human" page, so take Claude Artifact screenshots by hand: open
  the artifact in a browser window about 1280×800, screenshot it, and save it as
  `screenshots/<group_id>.jpg`.
- **Sound:** thumbnails are always silent. Each one runs isolated from the
  gallery, so it can't pick up a site's saved "music on" setting or the clicks
  you make in the gallery, and autoplay is switched off for it. A site's audio
  only plays in its single-site view (clicking a tile, or the slideshow), and
  it stops as soon as you move to another site or close the view, because the
  site's page is removed each time.
- **Who can see it:** a public Pages site is visible to anyone who has the URL,
  which is the same exposure the unauthenticated n8n webhook had. On GitHub
  Enterprise Cloud you can make the gallery's Pages site private instead.

## Keeping mirrored sites in sync

A few groups moved their site to a repo in a student's own GitHub account. For
those, the org repo (for example `um-lrc-hnr241/2026-fall-dolores`) was
replaced by a GitHub **fork** of the student's repo, so the org address keeps
working. The original org repo is kept under a `-original` name.

The **Sync forks** workflow (`.github/workflows/sync-forks.yml`) runs every 4
hours. It fast-forwards each repo listed in `.github/forks-to-sync.txt` to
match its upstream, and each sync is a normal push, so the org Pages site
republishes. Run it by hand from **Actions → Sync forks → Run workflow**.

**One-time setup: the `FORK_SYNC_TOKEN` secret**

1. Create a fine-grained personal access token (**Settings → Developer
   settings → Fine-grained tokens**) with:
   - **Resource owner:** `um-lrc-hnr241` (the org may need to approve it)
   - **Repository access:** only the repos in `forks-to-sync.txt`
   - **Permissions:** Contents: Read and write. If a student's repo ever
     changes files under `.github/workflows/`, also Workflows: Read and write.
2. In this repo, go to **Settings → Secrets and variables → Actions → New
   repository secret**, name it `FORK_SYNC_TOKEN`, and paste the token.
3. Run the workflow once by hand to check it.

**Adding another mirrored group**

1. Rename the group's org repo to `<name>-original`, fork the student's repo
   into the org under the old name, and turn on Pages for the fork (`main`,
   `/ (root)`).
2. Add the fork to `forks-to-sync.txt`, and give the token access to it.
3. In the registry sheet, set the group's `status` to `mirrored`, so the
   builder bot stops committing to the org copy.

**When a sync fails**

A failed run means a fork has commits its upstream doesn't (usually something
committed straight to the org copy), so it can't fast-forward. The run's
summary names the repo. Look at the fork's commits, then either discard them
(**Sync fork → Discard commits** on the repo page) or ask the group to bring
them into their repo.

GitHub turns off scheduled workflows in a repo with no commits for 60 days.
If that happens, re-enable it on the Actions tab.

## Later semesters

Instead of exporting a CSV by hand, the plan is to have the
**group-provisioning** workflow regenerate `sites.json` and commit it to this
repo whenever it creates a group or changes a group's visibility.
