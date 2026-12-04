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
- **Sites that refuse framing:** a site that sends `X-Frame-Options` or a
  `frame-ancestors` CSP shows a blank tile. Ordinary `*.github.io` Pages sites
  don't send either header.
- **Who can see it:** a public Pages site is visible to anyone who has the URL,
  which is the same exposure the unauthenticated n8n webhook had. On GitHub
  Enterprise Cloud you can make the gallery's Pages site private instead.

## Later semesters

Instead of exporting a CSV by hand, the plan is to have the
**group-provisioning** workflow regenerate `sites.json` and commit it to this
repo whenever it creates a group or changes a group's visibility.
