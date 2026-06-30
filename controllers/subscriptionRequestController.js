const pool = require('../models/db');

exports.createSubscriptionRequest = async (req, res) => {
    try {
        const { userId, firstName, lastName, email, plan, category } = req.body;

        if (!email || !plan) {
            return res.status(400).json({ error: 'Email and plan are required' });
        }

        const [result] = await pool.query(
            'INSERT INTO subscription_requests (userId, firstName, lastName, email, plan, category) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, firstName, lastName, email, plan, category]
        );

        res.status(201).json({ success: true, message: 'Subscription request recorded', requestId: result.insertId });
    } catch (error) {
        console.error('Create Subscription Request Error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getAllSubscriptionRequests = async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM subscription_requests ORDER BY created_at DESC');
        res.json(rows);
    } catch (error) {
        console.error('Get Subscription Requests Error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.updateRequestStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        await pool.query('UPDATE subscription_requests SET status = ? WHERE id = ?', [status, id]);
        res.json({ success: true, message: 'Request status updated' });
    } catch (error) {
        console.error('Update Request Status Error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.getPendingCount = async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT COUNT(*) as count FROM subscription_requests WHERE status = "pending"');
        res.json({ count: rows[0].count });
    } catch (error) {
        console.error('Get Pending Count Error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

exports.deleteSubscriptionRequest = async (req, res) => {
    try {
        const { id } = req.params;
        await pool.query('DELETE FROM subscription_requests WHERE id = ?', [id]);
        res.json({ success: true, message: 'Subscription request deleted' });
    } catch (error) {
        console.error('Delete Subscription Request Error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
