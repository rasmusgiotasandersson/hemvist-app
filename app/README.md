# Commonplace (working name)

The desktop app for projects built from this template. It lists your projects, finds the ones already on your computer, and opens each in its own window with an overview from its git history and the workspace editor. The direction and what is still open are in [PROJECT.md](../PROJECT.md).

## Run it from source

Needs Node, git and uv. From this folder:

```bash
npm install
npm start
```

`npm test` runs the unit tests.

## How it is put together

- `main.js`: the Electron main process. It opens the home window and one window per project, and only acts on folders in the registry.
- `projects.js`: the registry (`projects.json` in the app's data folder), finding projects under the home folder by their `.template-source` or `.template/AGENTS.md`, and reading a project's state from git. Plain Node, tested in `projects.test.js`.
- `servers.js`: starts a project's workspace server when its window opens and stops it when the window closes. It serves the workspace in this repository's `.template/workspace/` until the workspace moves into the app.
- `preload.js`: the only bridge between the pages and the main process.
- `renderer/`: the home view and the project window.
