# Vue 3 Hello (CDN, no build)

This is a minimal Vue 3 app that runs directly in the browser using the Vue CDN. No Node.js, bundlers, or build steps required.

## Run

Open `index.html` in a browser.

On Linux/macOS you can serve the folder locally (optional) to avoid any CSP/file URL quirks:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000/

## Files

- `index.html` — Loads Vue from the CDN and mounts the app
- `main.js` — The app logic, exposes a `message` reactive property
- `styles.css` — Simple styling

## Next steps

- Add components via `app.component('my-comp', { template: '...' })`
- Use `<script type="module">` if you want to split files, still without a bundler.
- Switch CDN to the dev build for warnings during development:

```html
<script src="https://unpkg.com/vue@3/dist/vue.global.js"></script>
```