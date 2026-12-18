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
npm create server-setup my-api --port 8080
~~~

Use a custom port while generating in the current directory:

~~~bash
npm create server-setup . --port 8080
~~~

**Note:** `npm create` may parse `--port` as an npm configuration option before launching the initializer. The CLI reads npm's `npm_config_port` environment value as a fallback, so the commands above work without the `--` separator. If you use the explicit separator form, the directly forwarded `--port` argument takes precedence.

## CLI options

| Option | Description | Default |
| --- | --- | --- |
| --port <number> | Port from 1 through 65535 | 5000 |
| --template <name> | Template name; currently only express is supported | express |
| --db-type <type> | sql or nosql | Prompt (TTY) or skip |
| --db <database> | postgresql, mysql or mongodb | Prompt (TTY) or skip |
| --orm <adapter> | prisma, drizzle, sequelize, typeorm, mongoose or native | Prompt (TTY) or skip |
| --help, -h | Show help | — |
| --version, -v | Show CLI version | — |

Examples:

~~~bash
npm create server-setup -- --help
npm create server-setup -- --version
npm create server-setup my-api -- --template express --port 8080
~~~

## Optional database scaffolding

The CLI can scaffold a database connection, or generate a plain Express backend with no database setup.

In an interactive terminal, running without database flags offers **Yes**, **No**, and **Not now**. Choosing No or Not now skips database files and database dependencies. Non-interactive invocation with no database flags also skips database setup.

Supported databases and adapters:

| Database | Supported adapters |
| --- | --- |
| PostgreSQL | Prisma, Drizzle, Sequelize, TypeORM, native `pg` driver |
| MySQL | Prisma, Drizzle, Sequelize, TypeORM, native `mysql2` driver |
| MongoDB | Mongoose, native `mongodb` driver |

Examples:

~~~bash
npm create server-setup my-api --db-type sql --db postgresql --orm prisma
npm create server-setup my-api --db mysql --orm drizzle
npm create server-setup my-api --db mongodb --orm mongoose
npm create server-setup . --port 8080
~~~

Use `--` before CLI options if your npm version consumes them. Alternatively, the initializer reads npm-provided `npm_config_db_type`, `npm_config_db`, `npm_config_orm` and `npm_config_port`.

The generator creates a local `.env` and a shareable `.env.example` containing only the selected database settings. For MongoDB this is `MONGO_URL`; for Prisma it is `DATABASE_URL`; other SQL adapters use `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`. Example credentials are placeholders, **not** production passwords. Supply real values locally before starting. The generated server attempts a database connection before listening, so database-enabled projects need their database available before `npm run dev`.

After generation, run `npm install`. For Prisma, also run `npm run db:generate`; for Drizzle, define schema tables and run `npm run db:generate` and `npm run db:migrate` as appropriate. Database creation, schema design, and starting a database service are not performed by the CLI. TypeORM disables automatic schema synchronization.

### Environment-file safety

Generated projects ignore `.env` and other local environment files in Git while allowing `.env.example` to be committed. Existing destination files are never overwritten. Failed generation removes only newly created files and folders.

## Generated structure

~~~text
my-api/
├── .env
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

