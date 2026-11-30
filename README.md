# create-server-setup

[![npm version](https://img.shields.io/npm/v/create-server-setup)](https://www.npmjs.com/package/create-server-setup)
[![npm downloads](https://img.shields.io/npm/dm/create-server-setup)](https://www.npmjs.com/package/create-server-setup)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js >=18](https://img.shields.io/badge/Node.js-%3E%3D18-brightgreen)](https://nodejs.org/)

**Create a modular Express.js backend in seconds with one command.**

`create-server-setup` is a cross-platform npm initializer that scaffolds a ready-to-customize Express.js backend. It gives you a consistent starting structure without installing dependencies or running commands on your behalf.

- **npm package:** [create-server-setup](https://www.npmjs.com/package/create-server-setup)
- **Source code:** [GitHub repository](https://github.com/Neel1292/backend-cli)
- **Issues and feature requests:** [GitHub Issues](https://github.com/Neel1292/backend-cli/issues)

## Contents

- [Requirements](#requirements)
- [Quick start](#quick-start)
- [CLI usage](#cli-usage)
- [Options](#options)
- [Destination safety](#destination-safety)
- [What gets generated](#what-gets-generated)
- [After generation](#after-generation)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [Contributing](#contributing)
- [License](#license)

## Requirements

- Node.js 18 or later
- npm (comes with Node.js)

Check your installed versions:

```bash
node --version
npm --version
```

## Quick start

Create a new backend project:

```bash
npm create server-setup my-api
```

Move into the generated directory, install its dependencies, and start the development server:

```bash
cd my-api
npm install
npm run dev
```

By default, the generated server listens on port `5000`.

## CLI usage

### Create a project in a named directory

```bash
npm create server-setup my-api
```

### Generate in the current directory

```bash
npm create server-setup .
```

The current directory must be empty. The CLI asks for confirmation before using an existing empty directory.

### Set a custom port

```bash
npm create server-setup my-api -- --port 8080
```

The `--` separator forwards the option to the initializer and is the recommended syntax with current npm versions.

### Display help or version

```bash
npm create server-setup -- --help
npm create server-setup -- --version
```

You can also run the installed binary directly:

```bash
npx create-server-setup my-api
```

## Options

| Option | Description | Default |
| --- | --- | --- |
| `<folder-name>` | Directory in which to generate the project | Required |
| `.` | Generate in the current directory | — |
| `--port <number>` | Port for the generated server | `5000` |
| `--template <name>` | Project template to use | `express` |
| `--help`, `-h` | Display usage information | — |
| `--version`, `-v` | Display CLI version | — |

Currently, `express` is the only supported template. Ports must be integers from `1` to `65535`.

## Destination safety

The CLI is designed to avoid overwriting your existing work:

- If the destination does not exist, it is created.
- If the destination exists and is empty, the CLI asks for confirmation.
- If the destination contains files or folders, generation is stopped.
- If the destination path exists as a file, generation is stopped.
- The generator creates files exclusively and does not intentionally overwrite existing files.

If generation fails partway through, inspect the destination before retrying.

## What gets generated

The Express template includes:

- Express 4 application setup
- Modular routes and controllers
- Environment-variable configuration with `dotenv`
- Security headers using `helmet`
- CORS configuration
- HTTP request logging with `morgan`
- Centralized not-found and error middleware
- A health-check endpoint at `GET /api/health`
- Nodemon-based development script
- Node.js production start script
- `.env.example` and a project-specific README

### Project structure

```text
my-api/
├── src/
│   ├── config/
│   │   └── env.js
│   ├── controllers/
│   │   └── health.controller.js
│   ├── middlewares/
│   │   ├── error.middleware.js
│   │   └── not-found.middleware.js
│   ├── routes/
│   │   ├── health.routes.js
│   │   └── index.js
│   ├── services/
│   ├── utils/
│   ├── app.js
│   └── server.js
├── .env.example
├── package.json
└── README.md
```

## After generation

The initializer deliberately leaves dependency installation and server startup under your control.

```bash
cd my-api
npm install
npm run dev
```

Available scripts in the generated project:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the server with Nodemon |
| `npm start` | Start the server with Node.js |

To test the health endpoint, open:

```text
http://localhost:5000/api/health
```

Replace `5000` with the port you selected, if different.

## Troubleshooting

### The destination directory is not empty

Choose another folder, or move/backup the existing files and use an empty directory. The CLI intentionally refuses to generate into a non-empty directory.

### The destination directory already exists and is empty

Run the command in an interactive terminal and confirm when prompted. Non-interactive environments cannot answer this confirmation prompt.

### Unknown template

Only the `express` template is currently available:

```bash
npm create server-setup my-api -- --template express
```

### Invalid port

Use a whole number between `1` and `65535`:

```bash
npm create server-setup my-api -- --port 8080
```

### The generated server does not start

Make sure you are inside the generated project, install its dependencies, and check that the selected port is not already in use:

```bash
npm install
npm run dev
```

## Development

Clone the repository and install nothing extra; the CLI and tests use Node.js built-in modules.

```bash
git clone https://github.com/Neel1292/backend-cli.git
cd backend-cli
npm test
```

The project requires Node.js 18 or later. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the code flow and [CONTRIBUTING.md](CONTRIBUTING.md) for contribution instructions.

## Contributing

Contributions, bug reports, documentation improvements, and feature suggestions are welcome.

1. Read the [Contributing Guide](CONTRIBUTING.md).
2. Check existing [issues](https://github.com/Neel1292/backend-cli/issues) before starting work.
3. Open an issue to discuss substantial changes.
4. Submit a pull request with a clear description and tests where applicable.

Please also read our [Code of Conduct](CODE_OF_CONDUCT.md).

## License

This project is licensed under the [MIT License](LICENSE).
