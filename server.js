const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();

const userRoutes = require('./routes/userRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const licenseRoutes = require('./routes/licenseRoutes');
const initDatabase = require('./config/initDb');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(bodyParser.json());

// API Bridge Middleware
const verifyBridgeKey = (req, res, next) => {
    const apiKey = req.headers['x-api-key'];
    const isSensitive = req.path.startsWith('/api/users/check/') || (req.path === '/api/users' && req.method === 'POST');

    if (isSensitive) {
        if (apiKey && apiKey === process.env.API_BRIDGE_KEY) {
            return next();
        }
        return res.status(403).json({ error: 'Unauthorized bridge access' });
    }
    next();
};

app.use(verifyBridgeKey);

// Routes
app.use('/api/users', userRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/license', licenseRoutes);

app.get('/', (req, res) => {
    res.send('Cloud Licensing Server API is running...');
});

// Initialize Database then Start Server
initDatabase().then(() => {
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Server running on ${PORT}`);
    });
}).catch(err => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
});
