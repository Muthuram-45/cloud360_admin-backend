const db = require('../models/db');
const { syncToPortal } = require('../utils/sync');

exports.validateLicense = async (req, res) => {
    const { subscription_key } = req.body;

    if (!subscription_key) {
        return res.status(400).json({ status: "invalid", message: "Subscription key is required" });
    }

    try {
        const [rows] = await db.query(
            'SELECT * FROM users WHERE subscription_key = ?',
            [subscription_key]
        );

        if (rows.length === 0) {
            return res.status(404).json({ status: "not_found", message: "Invalid subscription key" });
        }

        const user = rows[0];
        const now = new Date();
        const expiryDate = new Date(user.valid_until);

        if (user.status !== 'active') {
            return res.json({ status: user.status, valid_until: user.valid_until });
        }

        if (expiryDate < now) {
            await db.query('UPDATE users SET status = ? WHERE id = ?', ['expired', user.id]);
            return res.json({ status: "expired", valid_until: user.valid_until });
        }

        res.json({
            status: "active",
            valid_until: user.valid_until,
            company_name: user.company_name,
            plan: user.plan,
            email: user.email
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.activateLicense = async (req, res) => {
    const { email, key } = req.body;

    if (!email || !key) {
        return res.status(400).json({ error: "Email and activation key are required" });
    }

    try {
        const [rows] = await db.query(
            'SELECT * FROM users WHERE email = ? AND pending_key = ?',
            [email, key]
        );

        if (rows.length === 0) {
            return res.status(404).json({ error: "Invalid activation key or email" });
        }

        const user = rows[0];
        const planToActivate = user.pending_plan;

        let daysToAdd = 0;
        const normalized = planToActivate.toLowerCase().replace(/\s+/g, '');
        
        if (normalized === 'trial') daysToAdd = 7;
        else if (normalized === '1month') daysToAdd = 30;
        else if (normalized === '1year') daysToAdd = 365;
        else daysToAdd = 30;

        const validUntil = new Date();
        validUntil.setDate(validUntil.getDate() + daysToAdd);
        const formattedDate = validUntil.toISOString().split('T')[0];

        await db.query(
            `UPDATE users SET 
                plan = ?, 
                subscription_key = ?, 
                valid_until = ?, 
                pending_key = NULL, 
                pending_plan = NULL,
                status = 'active'
             WHERE id = ?`,
            [planToActivate, key, formattedDate, user.id]
        );

        if (user.category === 'company') {
            const domainId = (email.split('@')[1] || '').split('.')[0].toLowerCase();
            await db.query(
                `UPDATE users SET 
                    plan = ?, 
                    subscription_key = ?, 
                    valid_until = ?, 
                    pending_key = NULL, 
                    pending_plan = NULL,
                    status = 'active'
                 WHERE (company_name = ? OR email LIKE ?) AND category = "company"`,
                [planToActivate, key, formattedDate, user.company_name, `%@${domainId}%`]
            );

            const [members] = await db.query(
                `SELECT email, role FROM users WHERE (company_name = ? OR email LIKE ?) AND category = "company"`,
                [user.company_name, `%@${domainId}%`]
            );
            for (const member of members) {
                await syncToPortal(member.email);
            }
        } else {
            await syncToPortal(email);
        }

        await db.query(
            'INSERT INTO license_history (user_id, license_key, plan, expiry_date, status) VALUES (?, ?, ?, ?, ?)',
            [user.id, key, planToActivate, formattedDate, 'Active']
        );

        res.json({ 
            success: true, 
            message: "Subscription activated successfully",
            plan: planToActivate,
            valid_until: formattedDate
        });

    } catch (error) {
        console.error("Activation Error:", error.message);
        res.status(500).json({ error: error.message });
    }
};
