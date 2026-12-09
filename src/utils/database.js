'use strict';
const DATABASES = { mongodb: 'nosql', postgresql: 'sql', mysql: 'sql' };
const ORMS = {
  mongodb: ['mongoose', 'native'],
  sql: ['prisma', 'drizzle', 'sequelize', 'typeorm', 'native']
};
const LABELS = { mongoose: 'Mongoose', native: 'Native driver', prisma: 'Prisma', drizzle: 'Drizzle ORM', sequelize: 'Sequelize', typeorm: 'TypeORM' };
function resolveDatabase(database, orm) {
  if (!DATABASES[database]) throw new Error('Unsupported database. Choose mongodb, postgresql, or mysql.');
  if (!ORMS[DATABASES[database] === 'nosql' ? 'mongodb' : 'sql'].includes(orm)) throw new Error('Unsupported ORM/driver for ' + database + '.');
  return { database, type: DATABASES[database], orm, databaseLabel: database === 'mongodb' ? 'MongoDB' : database === 'postgresql' ? 'PostgreSQL' : 'MySQL', ormLabel: LABELS[orm] };
}
function getDependencies(s) {
  if (s.database === 'mongodb') return s.orm === 'mongoose' ? { mongoose: '^8.9.5' } : { mongodb: '^6.12.0' };
  const driver = s.database === 'postgresql' ? { pg: '^8.13.1' } : { mysql2: '^3.12.0' };
  const deps = {
    prisma: { '@prisma/client': '^6.0.0', ...driver },
    drizzle: { 'drizzle-orm': '^0.38.3', ...driver },
    sequelize: { sequelize: '^6.37.5', ...driver },
    typeorm: { typeorm: '^0.3.20', ...driver },
    native: driver
  };
  return deps[s.orm];
}
function getEnv(s) {
  if (s.database === 'mongodb') return 'MONGO_URL=mongodb://127.0.0.1:27017/my_database\n';
  if (s.orm === 'prisma') return 'DATABASE_URL=' + (s.database === 'postgresql' ? 'postgresql://DB_USER:DB_PASSWORD@DB_HOST:5432/DB_NAME?schema=public' : 'mysql://DB_USER:DB_PASSWORD@DB_HOST:3306/DB_NAME') + '\n';
  return 'DB_HOST=127.0.0.1\nDB_PORT=' + (s.database === 'postgresql' ? '5432' : '3306') + '\nDB_NAME=my_database\nDB_USER=your_username\nDB_PASSWORD=your_password\n';
}
function getConnectionSource(s) {
  if (s.database === 'mongodb' && s.orm === 'mongoose') return "const mongoose = require('mongoose');\nasync function connectDatabase() { await mongoose.connect(process.env.MONGO_URL); console.log('MongoDB connected'); }\nmodule.exports = { connectDatabase };\n";
  if (s.database === 'mongodb') return "const { MongoClient } = require('mongodb');\nlet client;\nasync function connectDatabase() { client = new MongoClient(process.env.MONGO_URL); await client.connect(); console.log('MongoDB connected'); return client.db(); }\nfunction getDatabase() { if (!client) throw new Error('Database is not connected'); return client.db(); }\nmodule.exports = { connectDatabase, getDatabase };\n";
  if (s.orm === 'prisma') return "const { PrismaClient } = require('@prisma/client');\nconst prisma = new PrismaClient();\nasync function connectDatabase() { await prisma.$connect(); console.log('Database connected'); }\nmodule.exports = { connectDatabase, prisma };\n";
  if (s.orm === 'sequelize') return "const { Sequelize } = require('sequelize');\nconst sequelize = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD, { host: process.env.DB_HOST, port: Number(process.env.DB_PORT), dialect: '" + (s.database === 'postgresql' ? 'postgres' : 'mysql') + "', logging: false });\nasync function connectDatabase() { await sequelize.authenticate(); console.log('Database connected'); }\nmodule.exports = { connectDatabase, sequelize };\n";
  if (s.orm === 'typeorm') return "const { DataSource } = require('typeorm');\nconst dataSource = new DataSource({ type: '" + (s.database === 'postgresql' ? 'postgres' : 'mysql') + "', host: process.env.DB_HOST, port: Number(process.env.DB_PORT), username: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, synchronize: false, entities: [] });\nasync function connectDatabase() { await dataSource.initialize(); console.log('Database connected'); }\nmodule.exports = { connectDatabase, dataSource };\n";
  if (s.orm === 'drizzle' && s.database === 'postgresql') return "const { Pool } = require('pg');\nconst { drizzle } = require('drizzle-orm/node-postgres');\nconst pool = new Pool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nconst db = drizzle(pool);\nasync function connectDatabase() { await pool.query('SELECT 1'); }\nmodule.exports = { connectDatabase, db, pool };\n";
  if (s.orm === 'drizzle') return "const mysql = require('mysql2/promise');\nconst { drizzle } = require('drizzle-orm/mysql2');\nconst pool = mysql.createPool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nconst db = drizzle(pool);\nasync function connectDatabase() { const c = await pool.getConnection(); c.release(); }\nmodule.exports = { connectDatabase, db, pool };\n";
  if (s.database === 'postgresql') return "const { Pool } = require('pg');\nconst pool = new Pool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nasync function connectDatabase() { await pool.query('SELECT 1'); }\nmodule.exports = { connectDatabase, pool };\n";
  return "const mysql = require('mysql2/promise');\nconst pool = mysql.createPool({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });\nasync function connectDatabase() { const c = await pool.getConnection(); c.release(); }\nmodule.exports = { connectDatabase, pool };\n";
}
function getOptionalFiles(s) {
  if (s.orm === 'prisma') return { 'prisma/schema.prisma': 'generator client {\n  provider = "prisma-client-js"\n}\n\ndatasource db {\n  provider = "' + (s.database === 'postgresql' ? 'postgresql' : 'mysql') + '"\n  url = env("DATABASE_URL")\n}\n' };
  if (s.orm === 'drizzle') return { 'drizzle.config.js': "module.exports = { schema: './src/database/schema.js', out: './drizzle', dialect: '" + (s.database === 'postgresql' ? 'postgresql' : 'mysql') + "', dbCredentials: { url: process.env.DATABASE_URL || '' } };\n", 'src/database/schema.js': "'use strict';\n// Define database tables with Drizzle ORM here.\nmodule.exports = {};\n" };
  return {};
}
module.exports = { DATABASES, resolveDatabase, getDependencies, getEnv, getConnectionSource, getOptionalFiles };