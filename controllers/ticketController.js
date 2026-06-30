const db = require('../models/db');

exports.getAllTickets = async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT t.*, u.user_type, u.email, u.firstname, u.lastname, u.company_name as client_name, u.category as client_category
            FROM tickets t 
            LEFT JOIN users u ON t.client_id = u.id 
            ORDER BY t.created_at DESC
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getClientTickets = async (req, res) => {
    const { client_id } = req.params;
    try {
        const [rows] = await db.query(
            'SELECT * FROM tickets WHERE client_id = ? ORDER BY created_at DESC',
            [client_id]
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createTicket = async (req, res) => {
    const { client_id, subject, issue, category, priority } = req.body;
    try {
        const [result] = await db.query(
            'INSERT INTO tickets (client_id, subject, issue, category, priority, status) VALUES (?, ?, ?, ?, ?, ?)',
            [client_id, subject, issue, category || 'General Inquiry', priority || 'Medium', 'open']
        );
        res.status(201).json({ id: result.insertId });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.updateTicket = async (req, res) => {
    const { id } = req.params;
    const { status, subject, issue, category, priority, admin_response } = req.body;
    try {
        await db.query(
            'UPDATE tickets SET status = ?, subject = ?, issue = ?, category = ?, priority = ?, admin_response = ? WHERE id = ?',
            [status, subject, issue, category, priority, admin_response, id]
        );
        res.json({ message: 'Ticket updated successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.closeTicket = async (req, res) => {
    const { id } = req.params;
    try {
        await db.query(
            'UPDATE tickets SET status = ?, closed_at = CURRENT_TIMESTAMP WHERE id = ?',
            ['complete', id]
        );
        res.json({ message: 'Ticket closed successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
