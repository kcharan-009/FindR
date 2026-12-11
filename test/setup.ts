import { existsSync } from 'node:fs';

// Integration tests need the real project settings from .env when it exists.
if (existsSync('.env')) process.loadEnvFile('.env');
