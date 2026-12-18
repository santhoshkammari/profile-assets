# profile-assets

Auto-updated GitHub contribution graph assets for LinkedIn.

## Files

- `contribution-graph.png` - raw screenshot of the GitHub profile calendar (798x162).
- `linkedin-card.png` - 1200x627 LinkedIn link-card image: heading ("N contributions in the last year"), subtitle and the full 12-month grid redrawn in bold greens.
- `index.html` - tiny page with Open Graph / Twitter card meta tags pointing at `linkedin-card.png` (for GitHub Pages link previews).
- `screenshot.js` - puppeteer script that writes both PNGs from the live profile page.
- `.github/workflows/screenshot.yml` - weekly (Sunday 06:00 UTC) refresh that commits both PNGs.

## Use on LinkedIn

1. **Featured card (image):** upload `linkedin-card.png` as media (Featured -> Add -> Media, or a post image). It is 1200x627, the LinkedIn link-card ratio.
2. **Link preview:** paste `https://santhoshkammari.github.io/profile-assets/` (GitHub Pages -> main branch) as a link; if the preview is stale, refresh it with the LinkedIn Post Inspector (https://www.linkedin.com/post-inspector/).

Raw image URL:
```
https://raw.githubusercontent.com/santhoshkammari/profile-assets/main/linkedin-card.png
```

Updates every Sunday via GitHub Actions.
