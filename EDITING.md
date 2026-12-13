# Editing Starship Alexandria

Edit the catalogs in `public/content/`. Validation rejects a second `content/` directory at the repository root.

- [Content authoring](docs/CONTENT_AUTHORING.md) covers excerpts, edition details, dialogue, journals and vaults.
- [Destination authoring](docs/THEME_AUTHORING.md) explains how to connect rooms, characters, clues and artwork to each site.

Use [sites.yaml](public/content/sites.yaml) for the transporter’s field notes, destination names, room names, workplaces and vault locations. Keep the keys stable so existing saves still recognize each site.

The [ship dialogue](public/content/gameloop.yaml) includes the opening transmission, the Curiosities hint and the epilogue.

After changing a site or the list of excerpts, refresh the game index and check your edits.

```bash
node scripts/refresh-game-index.mjs
npm run validate-content
```

Run `npm run check` for the full suite of local checks and a production build.
