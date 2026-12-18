'use strict';

const SQL_DATABASES = ['postgresql', 'mysql'];
const SQL_ORM_OPTIONS = ['prisma', 'drizzle', 'sequelize', 'typeorm', 'native'];
function resolveDatabase(options) {
  const { dbType, database, orm } = options;
  if (!dbType) { if (database || orm) throw new Error('Use --db-type when selecting a database adapter.'); return null; }
  if (dbType === 'sql') {
    if (!database || !SQL_DATABASES.includes(database)) throw new Error('SQL setup requires --db postgresql or mysql.');
    if (!orm || !SQL_ORM_OPTIONS.includes(orm)) throw new Error('SQL setup requires --orm prisma, drizzle, sequelize, typeorm, or native.');
  } else if (dbType === 'nosql') {
    if (database !== 'mongodb') throw new Error('NoSQL setup currently requires --db mongodb.');
    if (!['mongoose', 'native'].includes(orm)) throw new Error('MongoDB setup requires --orm mongoose or native.');
  } else throw new Error('Invalid database type. Choose sql or nosql.');
  return { dbType, database, orm };
}
function getDependencies(selection) {
  if (!selection) return { dependencies: {}, devDependencies: {} };
  const { database, orm } = selection;
  if (database === 'mongodb') return orm === 'mongoose' ? { dependencies: { mongoose: '^8.9.5' }, devDependencies: {} } : { dependencies: { mongodb: '^6.12.0' }, devDependencies: {} };
  const driver = database === 'postgresql' ? 'pg' : 'mysql2';
  const driverVersion = database === 'postgresql' ? '^8.13.1' : '^3.14.0';
  if (orm === 'prisma') return { dependencies: { '@prisma/client': '^6.0.0' }, devDependencies: { prisma: '^6.0.0' } };
  if (orm === 'drizzle') return { dependencies: { 'drizzle-orm': '^0.45.3', [driver]: driverVersion }, devDependencies: { 'drizzle-kit': '^0.31.0' } };
  if (orm === 'sequelize') return { dependencies: { sequelize: '^6.37.5', [driver]: driverVersion }, devDependencies: {} };
  if (orm === 'typeorm') return { dependencies: { typeorm: '^0.3.20', 'reflect-metadata': '^0.2.2', [driver]: driverVersion }, devDependencies: {} };
  return { dependencies: { [driver]: driverVersion }, devDependencies: {} };
}
function getEnvironment(selection) {
  if (!selection) return '';
  if (selection.database === 'mongodb') return '\n# MongoDB connection string\nMONGO_URL=mongodb://127.0.0.1:27017/my_database\n';
  if (selection.orm === 'prisma') {
    const url = selection.database === 'postgresql' ? 'postgresql://postgres:password@127.0.0.1:5432/my_database' : 'mysql://root:password@127.0.0.1:3306/my_database';
    return '\n# Prisma connection string\nDATABASE_URL="' + url + '"\n';
  }
  const port = selection.database === 'postgresql' ? '5432' : '3306';
  const user = selection.database === 'postgresql' ? 'postgres' : 'root';
  return '\n# Database connection settings\nDB_HOST=127.0.0.1\nDB_PORT=' + port + '\nDB_NAME=my_database\nDB_USER=' + user + '\nDB_PASSWORD=change_me\n';
}
function getConnectionSource(selection) {
  if (selection.database === 'mongodb' && selection.orm === 'mongoose') return "const mongoose = require('mongoose');\nasync function connectDatabase() { await mongoose.connect(process.env.MONGO_URL); console.log('MongoDB connected'); }\nmodule.exports = { connectDatabase, closeDatabase: () => mongoose.disconnect() };\n";
  if (selection.database === 'mongodb') return "const { MongoClient } = require('mongodb');\nlet client;\nasync function connectDatabase() { client = new MongoClient(process.env.MONGO_URL); await client.connect(); console.log('MongoDB connected'); return client.db(); }\nasync function closeDatabase() { if (client) await client.close(); }\nmodule.exports = { connectDatabase, closeDatabase };\n";
  if (selection.orm === 'prisma') return "const { PrismaClient } = require('@prisma/client');\nconst prisma = new PrismaClient();\nasync function connectDatabase() { await prisma.$connect(); console.log('Database connected'); }\nmodule.exports = { prisma, connectDatabase, closeDatabase: () => prisma.$disconnect() };\n";
  if (selection.orm === 'sequelize') return "const { Sequelize } = require('sequelize');\nconst sequelize = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD, { host: process.env.DB_HOST, port: Number(process.env.DB_PORT), dialect: '" + (selection.database === 'postgresql' ? 'postgres' : 'mysql') + "', logging: false });\nasync function connectDatabase() { await sequelize.authenticate(); console.log('Database connected'); }\nmodule.exports = { sequelize, connectDatabase, closeDatabase: () => sequelize.close() };\n";
  if (selection.orm === 'typeorm') return "require('reflect-metadata');\nconst { DataSource } = require('typeorm');\nconst dataSource = new DataSource({ type: '" + (selection.database === 'postgresql' ? 'postgres' : 'mysql') + "', host: process.env.DB_HOST, port: Number(process.env.DB_PORT), username: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, entities: [], migrations: [], synchronize: false });\nasync function connectDatabase() { await dataSource.initialize(); console.log('Database connected'); }\nasync function closeDatabase() { if (dataSource.isInitialized) await dataSource.destroy(); }\nmodule.exports = { dataSource, connectDatabase, closeDatabase };\n";
  if (selection.orm === 'drizzle' && selection.database === 'postgresql') return "const { Pool } = require('pg');\nconst { drizzle } = require('drizzle-orm/node-postgres');\nconst pool = new Pool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nconst db = drizzle(pool);\nasync function connectDatabase() { await pool.query('SELECT 1'); console.log('Database connected'); }\nmodule.exports = { db, pool, connectDatabase, closeDatabase: () => pool.end() };\n";
  if (selection.orm === 'drizzle') return "const mysql = require('mysql2/promise');\nconst { drizzle } = require('drizzle-orm/mysql2');\nconst pool = mysql.createPool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nconst db = drizzle(pool);\nasync function connectDatabase() { const connection = await pool.getConnection(); connection.release(); console.log('Database connected'); }\nmodule.exports = { db, pool, connectDatabase, closeDatabase: () => pool.end() };\n";
  if (selection.database === 'postgresql') return "const { Pool } = require('pg');\nconst pool = new Pool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nasync function connectDatabase() { await pool.query('SELECT 1'); console.log('Database connected'); }\nmodule.exports = { pool, connectDatabase, closeDatabase: () => pool.end() };\n";
  return "const mysql = require('mysql2/promise');\nconst pool = mysql.createPool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nasync function connectDatabase() { const connection = await pool.getConnection(); try { await connection.ping(); } finally { connection.release(); } console.log('Database connected'); }\nmodule.exports = { pool, connectDatabase, closeDatabase: () => pool.end() };\n";
}
function getOptionalFiles(selection) {
  if (!selection) return {};
  if (selection.orm === 'prisma') return {
    'prisma/schema.prisma': 'generator client {\n  provider = "prisma-client-js"\n}\n\ndatasource db {\n  provider = "' + (selection.database === 'postgresql' ? 'postgresql' : 'mysql') + '"\n  url = env("DATABASE_URL")\n}\n\n// Replace this sample model with your application models.\nmodel Example {\n  id Int @id @default(autoincrement())\n  name String\n}\n',
    'src/database/connection.js': getConnectionSource(selection)
  };
  const files = { 'src/database/connection.js': getConnectionSource(selection) };
  if (selection.orm === 'drizzle') {
    files['src/database/schema.js'] = '// Define your Drizzle tables in this file.\n';
    files['drizzle.config.js'] = "require('dotenv').config();\nmodule.exports = { schema: './src/database/schema.js', out: './drizzle', dialect: '" + selection.database + "', dbCredentials: { host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME } };\n";
  }
  return files;
}

function getServerSource(selection) {
  if (!selection) return null;
  return `const env = require('./config/env');
const app = require('./app');
const { connectDatabase, closeDatabase } = require('./database/connection');

async function startServer() {
  await connectDatabase();
  const server = app.listen(env.port, () => {
    console.log('Server running in ' + env.nodeEnv + ' mode on port ' + env.port);
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(signal + ' received. Shutting down gracefully.');
    server.close(async (error) => {
      try {
        await closeDatabase();
        if (error) {
          console.error('Server shutdown failed.');
          process.exitCode = 1;
        }
      } catch (closeError) {
        console.error('Database shutdown failed.');
        process.exitCode = 1;
      } finally {
        if (error || process.exitCode) process.exitCode = 1;
      }
    });
  };

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error) => {
  console.error('Unable to start the server or connect to the database. Check your database settings and ensure the database is running.');
  process.exitCode = 1;
});
`;
}
module.exports = { resolveDatabase, getDependencies, getEnvironment, getOptionalFiles, getServerSource };
