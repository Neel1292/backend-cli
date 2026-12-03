# create-server-setup

[![npm version](https://img.shields.io/npm/v/create-server-setup)](https://www.npmjs.com/package/create-server-setup)
[![npm downloads](https://img.shields.io/npm/dm/create-server-setup)](https://www.npmjs.com/package/create-server-setup)
[![Node.js](https://img.shields.io/node/v/create-server-setup)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A cross-platform npm initializer that scaffolds a modular Express.js backend. It creates the starter project while leaving dependency installation and server startup under your control.

## Features

- Windows, macOS, and Linux support
- Modular Express.js starter with routes and controllers
- Environment configuration and configurable port
- Health endpoint at GET /api/health
- Centralized 404 and error middleware
- Helmet, CORS, and Morgan middleware
- Nodemon development script and Node.js production script
- Destination checks designed to prevent overwriting existing files
- No automatic dependency installation or server startup

## Requirements

- Node.js 18 or later
- npm

## Quick start

~~~bash
npm create server-setup my-api
cd my-api
npm install
npm run dev
~~~

The server defaults to port 5000. Check http://localhost:5000/api/health.

Generate in the current directory (it must be empty):

~~~bash
npm create server-setup .
~~~

Use a custom port:

~~~bash
npm create server-setup my-api -- --port 8080
~~~

Use a custom port while generating in the current directory:

~~~bash
npm create server-setup . -- --port 8080
~~~

**Important:** Keep the `--` separator before initializer options. `npm create` is an alias for `npm init`; npm uses this separator to distinguish npm's own options from arguments intended for `create-server-setup`. Without it, npm may consume or interpret `--port` itself, so the initializer is not guaranteed to receive the option.

## CLI options

| Option | Description | Default |
| --- | --- | --- |
| --port <number> | Port from 1 through 65535 | 5000 |
| --template <name> | Template name; currently only express is supported | express |
| --help, -h | Show help | — |
| --version, -v | Show CLI version | — |

Examples:

~~~bash
npm create server-setup -- --help
npm create server-setup -- --version
npm create server-setup my-api -- --template express --port 8080
~~~

## Generated structure

~~~text
my-api/
├── .env.example
├── README.md
├── package.json
└── src/
    ├── config/
    │   └── env.js
    ├── controllers/
    │   └── health.controller.js
    ├── middlewares/
    │   ├── error.middleware.js
    │   └── not-found.middleware.js
    ├── routes/
    │   ├── health.routes.js
    │   └── index.js
    ├── services/
    ├── utils/
    ├── app.js
    └── server.js
~~~

The generated app includes Express, dotenv, CORS, Helmet, Morgan, and Nodemon. Available scripts:

| Command | Purpose |
| --- | --- |
| npm run dev | Start with Nodemon |
| npm start | Start with Node.js |

### Health endpoint

GET /api/health

Example response:

~~~json
{
  "success": true,
  "message": "API is healthy",
  "environment": "development"
}
~~~

## Destination safety

- A missing destination directory is created.
- An existing empty directory requires interactive confirmation.
- A directory containing files or folders is rejected.
- Declining confirmation cancels generation.
- Files are created using exclusive-write behavior; existing files are not overwritten.

## Development

~~~bash
git clone https://github.com/Neel1292/backend-cli.git
cd backend-cli
npm test
~~~

The project uses Node.js's built-in test runner. To run the CLI locally, use a safe test directory:

~~~bash
node /path/to/backend-cli/bin/cli.js sample-api
~~~

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Development guide](docs/DEVELOPMENT.md)
- [Release guide](docs/RELEASING.md)
- [Changelog](CHANGELOG.md)

## Contributing

Bug reports, feature suggestions, documentation updates, and code contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Community participation is governed by the [Code of Conduct](CODE_OF_CONDUCT.md).

- [Report a bug](https://github.com/Neel1292/backend-cli/issues/new?template=bug_report.yml)
- [Request a feature](https://github.com/Neel1292/backend-cli/issues/new?template=feature_request.yml)
- [Security policy](SECURITY.md)

## License

MIT. See [LICENSE](LICENSE).

