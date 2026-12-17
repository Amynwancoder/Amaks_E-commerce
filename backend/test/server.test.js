const assert = require('node:assert/strict');
const test = require('node:test');
const express = require('express');
const jwt = require('jsonwebtoken');
const db = require('../db');
const app = require('../server');
const authRoutes = require('../routes/auth');
const categoriesRoutes = require('../routes/categories');
const customersRoutes = require('../routes/customers');
const ordersRoutes = require('../routes/orders');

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

test('payment-profile rejects invalid payment method and non-4-digit card last4', async () => {
    const originalSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-secret';
    const token = jwt.sign({ id: 7, role: 'customer' }, process.env.JWT_SECRET);

    const authApp = express();
    authApp.use(express.json());
    authApp.use('/', authRoutes);

    try {
        await withServer(authApp, async (baseUrl) => {
            const badMethod = await fetch(`${baseUrl}/payment-profile`, {
                method: 'PUT',
                headers: {
                    'content-type': 'application/json',
                    authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ preferred_payment_method: 'crypto' })
            });
            assert.equal(badMethod.status, 400);

            const badLast4 = await fetch(`${baseUrl}/payment-profile`, {
                method: 'PUT',
                headers: {
                    'content-type': 'application/json',
                    authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    preferred_payment_method: 'card',
                    card_last4: '12ab'
                })
            });
            assert.equal(badLast4.status, 400);
        });
    } finally {
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    }
});

test('orders checkout validates payment method and required card/transfer payer info', async () => {
    const originalSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-secret';
    const token = jwt.sign({ id: 7, role: 'customer' }, process.env.JWT_SECRET);

    const orderApp = express();
    orderApp.use(express.json());
    orderApp.use('/', ordersRoutes);

    try {
        await withServer(orderApp, async (baseUrl) => {
            const missingPayer = await fetch(`${baseUrl}/`, {
                method: 'POST',
                headers: {
                    'content-type': 'application/json',
                    authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    delivery_address: '12 Admiralty Way, Lekki',
                    payment_method: 'bank_transfer',
                    items: [{ product_id: 1, quantity: 1 }]
                })
            });
            assert.equal(missingPayer.status, 400);

            const missingCardLast4 = await fetch(`${baseUrl}/`, {
                method: 'POST',
                headers: {
                    'content-type': 'application/json',
                    authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    delivery_address: '12 Admiralty Way, Lekki',
                    payment_method: 'card',
                    payer_name: 'Ada Obi',
                    items: [{ product_id: 1, quantity: 1 }]
                })
            });
            assert.equal(missingCardLast4.status, 400);
        });
    } finally {
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    }
});

test('admin-only customer wholesale, payment status, and category endpoints reject non-admin and validate admin input', async () => {
    const originalSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test-secret';
    const customerToken = jwt.sign({ id: 7, role: 'customer' }, process.env.JWT_SECRET);
    const adminToken = jwt.sign({ id: 1, role: 'admin' }, process.env.JWT_SECRET);

    const testApp = express();
    testApp.use(express.json());
    testApp.use('/customers', customersRoutes);
    testApp.use('/orders', ordersRoutes);
    testApp.use('/categories', categoriesRoutes);

    try {
        await withServer(testApp, async (baseUrl) => {
            const customerForbidden = await fetch(`${baseUrl}/customers/2/wholesale`, {
                method: 'PUT',
                headers: {
                    'content-type': 'application/json',
                    authorization: `Bearer ${customerToken}`
                },
                body: JSON.stringify({ wholesale_approved: true })
            });
            assert.equal(customerForbidden.status, 403);

            const invalidType = await fetch(`${baseUrl}/customers/2/wholesale`, {
                method: 'PUT',
                headers: {
                    'content-type': 'application/json',
                    authorization: `Bearer ${adminToken}`
                },
                body: JSON.stringify({ customer_type: 'vip' })
            });
            assert.equal(invalidType.status, 400);

            const invalidPaymentStatus = await fetch(`${baseUrl}/orders/1/payment`, {
                method: 'PUT',
                headers: {
                    'content-type': 'application/json',
                    authorization: `Bearer ${adminToken}`
                },
                body: JSON.stringify({ payment_status: 'unknown' })
            });
            assert.equal(invalidPaymentStatus.status, 400);

            const missingCategoryName = await fetch(`${baseUrl}/categories`, {
                method: 'POST',
                headers: {
                    'content-type': 'application/json',
                    authorization: `Bearer ${adminToken}`
                },
                body: JSON.stringify({ name: '   ' })
            });
            assert.equal(missingCategoryName.status, 400);
        });
    } finally {
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    }
});