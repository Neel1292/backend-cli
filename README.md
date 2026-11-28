# create-server-setup

A cross-platform npm initializer that scaffolds a modular Express.js backend.

## Requirements

- Node.js 18 or later
- npm

## Usage

Create a project in a new folder:

```bash
npm create server-setup my-api
```

Generate the project in the current directory:

```bash
npm create server-setup .
```

Choose a custom port (portable syntax for current npm versions):

```bash
npm create server-setup my-api -- --port 8080
```

Show help and version:

```bash
npm create server-setup -- --help
npm create server-setup -- --version
```

### About npm argument forwarding

The package accepts `--port`, `--template`, and `--help` as initializer arguments. Current npm documentation specifies the `--` separator to forward options to an initializer. Some older npm versions forward additional options directly, so commands such as `npm create server-setup my-api --port 8080` may work there, but are not portable across npm versions.

## Destination safety

- A destination that does not exist is created.
- An existing empty directory requires interactive confirmation.
- A directory containing any file or folder is rejected.
- Existing files are never overwritten or deleted.
- Use `.` to target the current directory; it follows the same empty-directory confirmation and non-empty-directory rejection rules.

## After generation

The CLI intentionally does not install dependencies or start the server. Run these commands yourself:

```bash
cd my-api
npm install
npm run dev
```

When generating in the current directory, skip the `cd` command.

## Generated backend

- Express.js with modular routes and controllers
- Environment configuration with port validation
- Helmet, CORS, Morgan, and JSON body parsing
- Centralized 404 and error middleware
- `GET /api/health` health endpoint
- Nodemon development script and Node.js production start script

## Development

Run the automated test suite:

```bash
npm test
```

## License

MIT
