﻿const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const rateLimit = require('express-rate-limit');

dotenv.config();

const authRoutes = require('./routes/auth');
const syncRoutes = require('./routes/sync');
const rankingRoutes = require('./routes/ranking');
const friendsRoutes = require('./routes/friends');
const userRoutes = require('./routes/user');
const uploadRoutes = require('./routes/upload');
const chatRoutes = require('./routes/chat');
const anilistRoutes = require('./routes/anilist');
const animeRoutes = require('./routes/anime');
const tmdbRoutes = require('./routes/tmdb');
const discussionsRoutes = require('./routes/discussions');
const adminRoutes = require('./routes/admin');
const profileRoutes = require('./routes/profile');
const seoRoutes = require('./routes/seo');

const app = express();

app.set('trust proxy', 1);

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const allowedOrigins = [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:5500',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
    'http://127.0.0.1:5500',
    'https://ani-pulse.netlify.app',
    'https://anipulse-uhti.onrender.com'
];

if (process.env.FRONTEND_URL) {
    process.env.FRONTEND_URL
        .split(',')
        .map((u) => u.trim().replace(/\/$/, ''))
        .filter(Boolean)
        .forEach((u) => {
            if (!allowedOrigins.includes(u)) allowedOrigins.push(u);
        });
}

app.use(
    cors({
        origin: (origin, cb) => {
            if (!origin) return cb(null, true);
            if (allowedOrigins.includes(origin)) return cb(null, true);
            console.log('❌ CORS blocked:', origin);
            cb(new Error('Not allowed by CORS'));
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
        exposedHeaders: ['Content-Range', 'X-Content-Range'],
        maxAge: 86400
    })
);

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
        const path = (req.originalUrl || req.url || '').split('?')[0];
        return (
            path === '/api/health' ||
            path === '/api/firebase-config' ||
            path === '/api/sync/status'
        );
    }
});
app.use('/api/', limiter);

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.get('/api/firebase-config', (req, res) => {
    res.json({
        apiKey: process.env.FIREBASE_API_KEY,
        authDomain:
            process.env.FIREBASE_AUTH_DOMAIN ||
            `${process.env.FIREBASE_PROJECT_ID}.firebaseapp.com`,
        projectId: process.env.FIREBASE_PROJECT_ID,
        storageBucket:
            process.env.FIREBASE_STORAGE_BUCKET ||
            `${process.env.FIREBASE_PROJECT_ID}.appspot.com`,
        messagingSenderId: process.env.FIREBASE_SENDER_ID,
        appId: process.env.FIREBASE_APP_ID
    });
});

app.use('/api/auth', authRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/ranking', rankingRoutes);
app.use('/api/friends', friendsRoutes);
app.use('/api/user', userRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/anilist', anilistRoutes);
app.use('/api/anime', animeRoutes);
app.use('/api/tmdb', tmdbRoutes);
app.use('/api/discussions', discussionsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/seo', seoRoutes);

app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development'
    });
});

app.use((req, res) => {
    res.status(404).json({ error: 'Not found', path: req.originalUrl });
});

app.use((err, req, res, next) => {
    console.error('❌ Error:', err.message);
    if (err.message === 'Not allowed by CORS') {
        return res.status(403).json({ error: 'CORS blocked: Origin not allowed' });
    }
    res.status(500).json({
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 Server running on http://0.0.0.0:${PORT}`);
    console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));