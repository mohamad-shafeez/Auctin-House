import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import User from '../models/User.js';

const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

let developmentSecret;

function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be configured in production');
  }
  if (!developmentSecret) {
    developmentSecret = crypto.randomBytes(32).toString('hex');
    console.warn('[auth] JWT_SECRET is not set; using an ephemeral development secret');
  }
  return developmentSecret;
}

export function getAllowedOrigins() {
  const configured = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return configured.length
    ? configured
    : ['http://localhost:5173', 'http://127.0.0.1:5173'];
}

export function corsOrigin(origin, callback) {
  if (!origin || getAllowedOrigins().includes(origin)) {
    return callback(null, true);
  }
  return callback(null, false);
}

export function signAccessToken(user) {
  if (!user?._id) throw new Error('Cannot sign a token for a user without an id');
  return jwt.sign(
    {
      sub: String(user._id),
      uid: user.uid,
      role: user.role || 'user',
    },
    getJwtSecret(),
    { expiresIn: '2h', issuer: 'auction-house' }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getJwtSecret(), { issuer: 'auction-house' });
}

export async function verifyFirebaseIdToken(idToken) {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) {
    throw new Error('FIREBASE_PROJECT_ID is not configured');
  }

  const { payload } = await jwtVerify(idToken, FIREBASE_JWKS, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
  });

  if (!payload.sub) throw new Error('Firebase token is missing a subject');

  return {
    uid: payload.sub,
    email: payload.email || '',
    name: payload.name || 'Auction House user',
    phoneNumber: payload.phone_number || '',
    avatar: payload.picture || '',
  };
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ message: 'User no longer exists' });
    if (user.isBanned) return res.status(403).json({ message: 'This account is suspended' });
    req.auth = payload;
    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }
    return next();
  };
}
