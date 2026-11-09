# Faruma Font Asset Directory

This directory is configured to load the official **Faruma** font for Dhivehi Thaana typography across Ridhali.

### Instructions:
Please place the official Faruma font files in this folder with the following filenames:
1. `Faruma.woff2` (Recommended modern web format)
2. `Faruma.woff` (Fallback format)
3. `Faruma.ttf` (Standard TrueType font)

The application automatically registers `@font-face` in `src/app/globals.css` pointing to:
- `url('/fonts/Faruma.woff2') format('woff2')`
- `url('/fonts/Faruma.woff') format('woff')`
- `url('/fonts/Faruma.ttf') format('truetype')`
- with fallback to locally installed `'Faruma'` font and standard Thaana system fonts (`'MV Waheed'`, `'MV Faseyha'`, `'Noto Sans Thaana'`).

