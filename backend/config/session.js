const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const pool = require('./db');

const isProd = process.env.NODE_ENV === 'production';
const MAX_AGE = (Number(process.env.SESSION_MAX_AGE_HOURS) || 2) * 60 * 60 * 1000;
const COOKIE_NAME = 'hackhub.sid';

// Vercel (frontend) and Render (backend) are different sites, so the cookie must be
// SameSite=None; Secure in production. Locally (http://localhost) Lax is fine.
const clearOptions = { path: '/', httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax' };
const cookieOptions = { ...clearOptions, maxAge: MAX_AGE };

const store = new MySQLStore(
  {
    clearExpired: true,
    checkExpirationInterval: 15 * 60 * 1000,
    expiration: MAX_AGE,
    createDatabaseTable: false, // created by database/schema.sql
  },
  pool
);

const sessionMiddleware = session({
  name: COOKIE_NAME,
  secret: process.env.SESSION_SECRET,
  store,
  resave: false,
  saveUninitialized: false,
  rolling: true, // sliding expiration
  proxy: true, // trust X-Forwarded-Proto from Render's proxy so Secure cookies are set
  cookie: cookieOptions,
});

module.exports = { sessionMiddleware, COOKIE_NAME, cookieOptions, clearOptions };
