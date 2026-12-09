'use strict';

const SQL_DATABASES = ['postgresql', 'mysql'];
const SQL_ORM_OPTIONS = ['prisma', 'drizzle', 'sequelize', 'typeorm', 'native'];
const MONGO_OPTIONS = ['mongoose', 'native'];

function resolveDatabase(options) {
  const { dbType, database, orm } = options;
  if (!dbType) {
    if (database || orm) throw new Error('Use --db-type when selecting a database adapter.');
    return null;
  }

  if (dbType === 'sql') {
    if (database && !SQL_DATABASES.includes(database)) {
      throw new Error('SQL supports --db postgresql or mysql.');
    }
    if (orm && !SQL_ORM_OPTIONS.includes(orm)) {
      throw new Error('SQL supports --orm prisma, drizzle, sequelize, typeorm, or native.');
    }
    if (!database || !orm) {
      throw new Error('SQL database setup requires both --db and --orm in non-interactive mode.');
    }
  } else if (dbType === 'nosql') {
    if (database && database !== 'mongodb') throw new Error('NoSQL currently supports --db mongodb.');
    if (orm && !MONGO_OPTIONS.includes(orm)) {
      throw new Error('MongoDB supports --orm mongoose or native.');
    }
    if (!database || !orm) {
      throw new Error('MongoDB setup requires --db mongodb and --orm mongoose or native in non-interactive mode.');
    }
  }
  return { dbType, database, orm };
}

function getDependencies(selection) {
  if (!selection) return { dependencies: {}, devDependencies: {} };
  const { database, orm } = selection;
  if (database === 'mongodb') {
    return orm === 'mongoose'
      ? { dependencies: { mongoose: '^8.9.5' }, devDependencies: {} }
      : { dependencies: { mongodb: '^6.12.0' }, devDependencies: {} };
  }

  const driver = database === 'postgresql' ? 'pg' : 'mysql2';
  if (orm === 'prisma') {
    return { dependencies: { '@prisma/client': '^6.19.0' }, devDependencies: { prisma: '^6.19.0' } };
  }
  if (orm === 'drizzle') {
    return {
      dependencies: { 'drizzle-orm': '^0.44.7', [driver]: database === 'postgresql' ? '^8.13.1' : '^3.14.0' },
      devDependencies: { 'drizzle-kit': '^0.31.5' }
    };
  }
  if (orm === 'sequelize') return { dependencies: { sequelize: '^6.37.5', [driver]: database === 'postgresql' ? '^8.13.1' : '^3.14.0' }, devDependencies: {} };
  if (orm === 'typeorm') return { dependencies: { typeorm: '^0.3.20', 'reflect-metadata': '^0.2.2', [driver]: database === 'postgresql' ? '^8.13.1' : '^3.14.0' }, devDependencies: {} };
  return { dependencies: { [driver]: database === 'postgresql' ? '^8.13.1' : '^3.14.0' }, devDependencies: {} };
}

function getEnvironment(selection) {
  if (!selection) return '';
  if (selection.database === 'mongodb') {
    return '\n# MongoDB connection string\nMONGO_URL=mongodb://127.0.0.1:27017/my_database\n';
  }
  if (selection.orm === 'prisma') {
    const url = selection.database === 'postgresql'
      ? 'postgresql://postgres:password@127.0.0.1:5432/my_database'
      : 'mysql://root:password@127.0.0.1:3306/my_database';
    return `\n# Prisma connection string\nDATABASE_URL="${url}"\n`;
  }
  const port = selection.database === 'postgresql' ? '5432' : '3306';
  const user = selection.database === 'postgresql' ? 'postgres' : 'root';
  return `\n# Database connection settings\nDB_HOST=127.0.0.1\nDB_PORT=${port}\nDB_NAME=my_database\nDB_USER=${user}\nDB_PASSWORD=change_me\n`;
}

function getConnectionSource(selection) {
  if (!selection) return null;
  const { database, orm } = selection;
  if (database === 'mongodb' && orm === 'mongoose') {
    return `const mongoose = require('mongoose');\n\nasync function connectDatabase() {\n  await mongoose.connect(process.env.MONGO_URL);\n  console.log('MongoDB connected');\n}\n\nmodule.exports = { connectDatabase };\n`;
  }
  if (database === 'mongodb') {
    return `const { MongoClient } = require('mongodb');\n\nlet client;\nasync function connectDatabase() {\n  client = new MongoClient(process.env.MONGO_URL);\n  await client.connect();\n  console.log('MongoDB connected');\n  return client.db();\n}\n\nmodule.exports = { connectDatabase };\n`;
  }
  if (orm === 'prisma') {
    return `const { PrismaClient } = require('@prisma/client');\nconst prisma = new PrismaClient();\n\nasync function connectDatabase() {\n  await prisma.$connect();\n  console.log('Database connected');\n}\n\nmodule.exports = { prisma, connectDatabase };\n`;
  }
  if (orm === 'drizzle') {
    const driver = database === 'postgresql' ? 'pg' : 'mysql2/promise';
    const factory = database === 'postgresql'
      ? `const pool = new Pool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nconst db = drizzle(pool);`
      : `const pool = mysql.createPool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nconst db = drizzle(pool);`;
    const imports = database === 'postgresql'
      ? `const { Pool } = require('pg');\nconst { drizzle } = require('drizzle-orm/node-postgres');`
      : `const mysql = require('mysql2/promise');\nconst { drizzle } = require('drizzle-orm/mysql2');`;
    return `${imports}\n\n${factory}\n\nasync function connectDatabase() {\n  await pool.query(${database === 'postgresql' ? "'SELECT 1'" : "'SELECT 1'"});\n  console.log('Database connected');\n}\n\nmodule.exports = { db, connectDatabase };\n`;
  }
  if (orm === 'sequelize') {
    return `const { Sequelize } = require('sequelize');\nconst sequelize = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD, { host: process.env.DB_HOST, port: Number(process.env.DB_PORT), dialect: '${database === 'postgresql' ? 'postgres' : 'mysql'}', logging: false });\n\nasync function connectDatabase() {\n  await sequelize.authenticate();\n  console.log('Database connected');\n}\n\nmodule.exports = { sequelize, connectDatabase };\n`;
  }
  if (orm === 'typeorm') {
    return `require('reflect-metadata');\nconst { DataSource } = require('typeorm');\nconst dataSource = new DataSource({ type: '${database === 'postgresql' ? 'postgres' : 'mysql'}', host: process.env.DB_HOST, port: Number(process.env.DB_PORT), username: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, entities: [], migrations: [], synchronize: false });\n\nasync function connectDatabase() {\n  await dataSource.initialize();\n  console.log('Database connected');\n}\n\nmodule.exports = { dataSource, connectDatabase };\n`;
  }
  const driver = database === 'postgresql' ? 'pg' : 'mysql2/promise';
  const client = database === 'postgresql'
    ? `const { Pool } = require('pg');\nconst pool = new Pool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nasync function connectDatabase() { await pool.query('SELECT 1'); console.log('Database connected'); }\nmodule.exports = { pool, connectDatabase };`
    : `const mysql = require('mysql2/promise');\nconst pool = mysql.createPool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nasync function connectDatabase() { const connection = await pool.getConnection(); try { await connection.ping(); } finally { connection.release(); } console.log('Database connected'); }\nmodule.exports = { pool, connectDatabase };`;
  return `${client}\n`;
}

function getOptionalFiles(selection) {
  if (!selection) return {};
  if (selection.orm === 'prisma') {
    const provider = selection.database === 'postgresql' ? 'postgresql' : 'mysql';
    return {
      'prisma/schema.prisma': `generator client {\n  provider = "prisma-client-js"\n}\n\ndatasource db {\n  provider = "${provider}"\n  url      = env("DATABASE_URL")\n}\n`,
      'src/database/client.js': getConnectionSource(selection)
    };
  }
  return { 'src/database/connection.js': getConnectionSource(selection) };
}

module.exports = { resolveDatabase, getDependencies, getEnvironment, getOptionalFiles };
