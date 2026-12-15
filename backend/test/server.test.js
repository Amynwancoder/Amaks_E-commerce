const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const db = require('../db');
const app = require('../server');
const authRoutes = require('../routes/auth');

async function withServer(application, callback) {
    const server = application.listen(0, '127.0.0.1');

    await new Promise((resolve, reject) => {
        server.once('listening', resolve);
        server.once('error', reject);
    });

    try {
        const address = server.address();
        await callback(`http://127.0.0.1:${address.port}`);
    } finally {
        await new Promise((resolve) => server.close(resolve));
    }
}

test('database outages keep liveness available and fail readiness closed', async () => {
    const originalQuery = db.query;
    db.query = async () => {
        throw new Error('simulated database outage');
    };

    try {
        await withServer(app, async (baseUrl) => {
            const health = await fetch(`${baseUrl}/api/health`);
            const readiness = await fetch(`${baseUrl}/api/ready`);
            const products = await fetch(`${baseUrl}/api/products`);

            assert.equal(health.status, 200);
            assert.equal(readiness.status, 503);
            assert.equal(products.status, 503);
        });
    } finally {
        db.query = originalQuery;
    }
});

test('authentication does not query the database without JWT_SECRET', async () => {
    const originalQuery = db.query;
    const originalSecret = process.env.JWT_SECRET;
    let queryCount = 0;
    db.query = async () => {
        queryCount += 1;
        throw new Error('database query should not run');
    };
    delete process.env.JWT_SECRET;

    const authApp = express();
    authApp.use(express.json());
    authApp.use('/', authRoutes);

    try {
        await withServer(authApp, async (baseUrl) => {
            const body = JSON.stringify({
                full_name: 'Test User',
                email: 'test@example.com',
                password: 'secret123'
            });
            const register = await fetch(`${baseUrl}/register`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body
            });
            const login = await fetch(`${baseUrl}/login`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ email: 'test@example.com', password: 'secret123' })
            });

            assert.equal(register.status, 503);
            assert.equal(login.status, 503);
            assert.equal(queryCount, 0);
        });
    } finally {
        db.query = originalQuery;
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    }
});