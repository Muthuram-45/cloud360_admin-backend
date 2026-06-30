const db = require('../models/db');
const axios = require('axios');
const nodemailer = require('nodemailer');
const { syncToPortal } = require('../utils/sync');

const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
        user: 'muthuram921@gmail.com',
        pass: 'clkz ubzz dyjq jwdt',
    },
});

const sendActivationEmail = async (email, firstName, planName, activationKey) => {
    const portalUrl = process.env.PORTAL_FRONTEND_URL || 'http://localhost:5173/subscription';
    
    const mailOptions = {
        from: '"Cloud360 Subscription" <muthuram921@gmail.com>',
        to: email,
        subject: `Your Cloud360 ${planName} Subscription is Ready!`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
                <div style="text-align: center; margin-bottom: 30px;">
                    <h1 style="color: #2563eb; margin: 0;">Cloud360</h1>
                    <p style="color: #64748b; font-size: 16px; margin-top: 5px;">Empowering your data engineering</p>
                </div>
                
                <h2 style="color: #1e293b; border-bottom: 2px solid #f1f5f9; padding-bottom: 10px;">Hello ${firstName},</h2>
                
                <p style="font-size: 16px; color: #334155; line-height: 1.6;">
                    We are excited to let you know that your subscription to the <strong>${planName}</strong> plan has been prepared.
                </p>
                
                <div style="background-color: #f8fafc; border: 1px dashed #cbd5e1; padding: 20px; text-align: center; margin: 30px 0; border-radius: 8px;">
                    <p style="margin: 0 0 10px 0; color: #64748b; font-size: 14px; text-transform: uppercase; font-weight: bold; letter-spacing: 1px;">Your Activation Key</p>
                    <div style="font-family: 'Courier New', monospace; font-size: 24px; color: #2563eb; font-weight: bold; letter-spacing: 2px; background: white; padding: 10px; display: inline-block; border-radius: 4px; border: 1px solid #e2e8f0;">
                        ${activationKey}
                    </div>
                </div>
                
                <div style="background-color: #eff6ff; padding: 15px; border-radius: 8px; border-left: 4px solid #3b82f6; margin-bottom: 30px;">
                    <p style="margin: 0; color: #1e40af; font-size: 15px;">
                        <strong>Quick Activation Steps:</strong><br/>
                        1. Login to your <a href="${portalUrl}" style="color: #2563eb; text-decoration: none; font-weight: bold;">Cloud360 Portal</a><br/>
                        2. Go to the <strong>Subscription</strong> page.<br/>
                        3. Click on <strong>Activate</strong> and enter your key above.
                    </p>
                </div>
                
                <p style="font-size: 14px; color: #64748b; margin-top: 40px; border-top: 1px solid #f1f5f9; padding-top: 20px; text-align: center;">
                    If you did not request this change, please contact our support team immediately.
                </p>
            </div>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`[Email] Activation key sent to ${email}`);
        return true;
    } catch (error) {
        console.error(`[Email] Failed to send activation email: ${error.message}`);
        return false;
    }
};

const generateSubscriptionKey = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let result = '';
    for (let i = 0; i < 16; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result.match(/.{1,4}/g).join('-');
};

const getCompanyIdentifier = (email) => {
    if (!email || !email.includes('@')) return null;
    const domainPart = email.split('@')[1];
    return domainPart.split('.')[0].toLowerCase();
};


exports.getAllUsers = async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM users ORDER BY created_at DESC');
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createUser = async (req, res) => {
    const { id, firstname, lastname, email, contact, password, user_type, role, plan, valid_until, category, company_name } = req.body;
    
    let subscription_key = generateSubscriptionKey();
    let final_plan = plan;
    let final_valid_until = valid_until;

    try {
        // If company user, check if someone from the same company already has a key
        if (category === 'company') {
            const domainId = getCompanyIdentifier(email);
            const [companyRows] = await db.query(
                `SELECT subscription_key, plan, valid_until FROM users 
                 WHERE (company_name = ? OR email LIKE ?) AND category = "company" 
                 AND subscription_key IS NOT NULL LIMIT 1`,
                [company_name, `%@${domainId}%`]
            );
            if (companyRows.length > 0) {
                subscription_key = companyRows[0].subscription_key;
                final_plan = companyRows[0].plan;
                final_valid_until = companyRows[0].valid_until;
            }
        }

        const isManualPlan = (p) => {
            const normalized = (p || '').toLowerCase().replace(/\s+/g, '');
            return normalized === '1month' || normalized === '1year';
        };

        const isTrialPlan = (p) => (p || '').toLowerCase().replace(/\s+/g, '') === 'trial';

        let query, params;
        if (final_plan && isManualPlan(final_plan)) {
            // Store as pending
            query = id 
                ? 'INSERT INTO users (id, firstname, lastname, email, contact, password, user_type, role, plan, valid_until, category, subscription_key, company_name, pending_key, pending_plan) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                : 'INSERT INTO users (firstname, lastname, email, contact, password, user_type, role, plan, valid_until, category, subscription_key, company_name, pending_key, pending_plan) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
            
            params = id
                ? [id, firstname, lastname, email, contact, password, user_type || 'client', role || 'employee', 'None', null, category || 'individual', null, company_name, subscription_key, final_plan]
                : [firstname, lastname, email, contact, password, user_type || 'client', role || 'employee', 'None', null, category || 'individual', null, company_name, subscription_key, final_plan];
        } else if (final_plan && isTrialPlan(final_plan)) {
            // Activate Trial immediately
            query = id
                ? 'INSERT INTO users (id, firstname, lastname, email, contact, password, user_type, role, plan, valid_until, category, subscription_key, company_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                : 'INSERT INTO users (firstname, lastname, email, contact, password, user_type, role, plan, valid_until, category, subscription_key, company_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
            
            params = id
                ? [id, firstname, lastname, email, contact, password, user_type || 'client', role || 'employee', 'Trial', final_valid_until, category || 'individual', subscription_key, company_name]
                : [firstname, lastname, email, contact, password, user_type || 'client', role || 'employee', 'Trial', final_valid_until, category || 'individual', subscription_key, company_name];
        } else {
            // No plan or 'None'
            query = id
                ? 'INSERT INTO users (id, firstname, lastname, email, contact, password, user_type, role, plan, valid_until, category, subscription_key, company_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                : 'INSERT INTO users (firstname, lastname, email, contact, password, user_type, role, plan, valid_until, category, subscription_key, company_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
            
            params = id
                ? [id, firstname, lastname, email, contact, password, user_type || 'client', role || 'employee', final_plan, final_valid_until, category || 'individual', subscription_key, company_name]
                : [firstname, lastname, email, contact, password, user_type || 'client', role || 'employee', final_plan, final_valid_until, category || 'individual', subscription_key, company_name];
        }

        const [result] = await db.query(query, params);
        const userId = id || result.insertId;

        // Add to history (Initial state)
        await db.query(
            'INSERT INTO license_history (user_id, license_key, plan, expiry_date, status) VALUES (?, ?, ?, ?, ?)',
            [userId, subscription_key, final_plan, final_valid_until, 'Pending']
        );

        // Send activation email if it's a manual activation plan (1m/1y)
        let emailSent = false;
        if (final_plan && isManualPlan(final_plan)) {
            const shouldSendEmail = category !== 'company' || (role && role.toLowerCase() === 'manager');
            if (shouldSendEmail) {
                emailSent = await sendActivationEmail(email, firstname, final_plan, subscription_key);
            }
        }

        // Sync to Portal (Note: Portal sync logic now skips plan fields)
        await syncToPortal(email);

        res.status(201).json({ 
            id: userId, 
            subscription_key,
            email_sent: emailSent
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const normalizePlan = (p) => (p || '').toLowerCase().replace(/\s+/g, '');

exports.updateUser = async (req, res) => {
    const { id } = req.params;
    const { firstname, lastname, email, contact, password, user_type, role, plan, valid_until, status, category, company_name } = req.body;

    try {
        // Get current user data to check for changes
        const [currentUser] = await db.query('SELECT plan, subscription_key, company_name, category, role FROM users WHERE id = ?', [id]);
        const user = currentUser[0];

        const isManualPlan = (p) => {
            const normalized = (p || '').toLowerCase().replace(/\s+/g, '');
            return normalized === '1month' || normalized === '1year';
        };
        const isTrialPlan = (p) => (p || '').toLowerCase().replace(/\s+/g, '') === 'trial';

        let newKey = user.subscription_key;
        let pendingKey = null;
        let pendingPlan = null;
        let currentPlan = user.plan;
        let currentValidUntil = user.valid_until;

        const planChanged = user && normalizePlan(user.plan) !== normalizePlan(plan);

        // If plan changes
        if (planChanged) {
            const normPlan = normalizePlan(plan);
            if (isManualPlan(plan)) {
                // Manual activation needed
                pendingKey = generateSubscriptionKey();
                pendingPlan = plan;
                // Plan stays constant (None if initializing or previous plan)
            } else if (isTrialPlan(plan)) {
                // Activate Trial immediately
                currentPlan = 'Trial';
                const trialExpiry = new Date();
                trialExpiry.setDate(trialExpiry.getDate() + 7);
                currentValidUntil = trialExpiry.toISOString().split('T')[0];
                newKey = generateSubscriptionKey();
                pendingKey = null;
                pendingPlan = null;
            } else if (normPlan === 'none') {
                currentPlan = 'None';
                currentValidUntil = null;
                newKey = null;
                pendingKey = null;
                pendingPlan = null;
            } else {
                // Other plans (if any)
                currentPlan = plan;
                currentValidUntil = valid_until;
                pendingKey = null;
                pendingPlan = null;
            }
        }

        let query, params;
        if (password) {
            query = 'UPDATE users SET firstname = ?, lastname = ?, email = ?, contact = ?, password = ?, user_type = ?, role = ?, status = ?, category = ?, company_name = ?, pending_key = ?, pending_plan = ?, plan = ?, valid_until = ?, subscription_key = ? WHERE id = ?';
            params = [firstname, lastname, email, contact, password, user_type, role || user.role || 'employee', status, category, company_name, pendingKey, pendingPlan, currentPlan, currentValidUntil, newKey, id];
        } else {
            query = 'UPDATE users SET firstname = ?, lastname = ?, email = ?, contact = ?, user_type = ?, role = ?, status = ?, category = ?, company_name = ?, pending_key = ?, pending_plan = ?, plan = ?, valid_until = ?, subscription_key = ? WHERE id = ?';
            params = [firstname, lastname, email, contact, user_type, role || user.role || 'employee', status, category, company_name, pendingKey, pendingPlan, currentPlan, currentValidUntil, newKey, id];
        }

        // Update the primary user
        await db.query(query, params);

        // Send activation email if plan changed
        let emailSent = false;
        if (planChanged && pendingKey) {
            const currentRole = role || user.role;
            const shouldSendEmail = category !== 'company' || (currentRole && currentRole.toLowerCase() === 'manager');
            if (shouldSendEmail) {
                emailSent = await sendActivationEmail(email, firstname, pendingPlan, pendingKey);
            }
        }

        // SYNC: If it's a company user, update ALL company members
        if (category === 'company') {
            const domainId = getCompanyIdentifier(email);
            await db.query(
                `UPDATE users SET status = ?, pending_key = ?, pending_plan = ?, plan = ?, valid_until = ?, subscription_key = ? 
                 WHERE (company_name = ? OR email LIKE ?) AND category = "company"`,
                [status, pendingKey, pendingPlan, currentPlan, currentValidUntil, newKey, company_name, `%@${domainId}%`]
            );
            
            const [members] = await db.query(
                `SELECT id, email, firstname, role FROM users 
                 WHERE (company_name = ? OR email LIKE ?) AND category = "company"`, 
                [company_name, `%@${domainId}%`]
            );
            for (const member of members) {
                if (planChanged) {
                    if (pendingKey) {
                        // Manual Plan
                        await db.query(
                            'INSERT INTO license_history (user_id, license_key, plan, status) VALUES (?, ?, ?, ?)',
                            [member.id, pendingKey, pendingPlan, 'Pending']
                        );
                        if (member.email !== email) {
                            // Only send to managers for company accounts
                            if (member.role && member.role.toLowerCase() === 'manager') {
                                await sendActivationEmail(member.email, member.firstname, pendingPlan, pendingKey);
                            }
                        }
                    } else if (currentPlan === 'Trial') {
                        // Auto Trial
                        await db.query(
                            'INSERT INTO license_history (user_id, license_key, plan, expiry_date, status) VALUES (?, ?, ?, ?, ?)',
                            [member.id, newKey, 'Trial', currentValidUntil, 'Active']
                        );
                    }
                }
                await syncToPortal(member.email);
            }
        } else {
            // Individual user history
            if (planChanged) {
                if (pendingKey) {
                    await db.query(
                        'INSERT INTO license_history (user_id, license_key, plan, status) VALUES (?, ?, ?, ?)',
                        [id, pendingKey, pendingPlan, 'Pending']
                    );
                } else if (currentPlan === 'Trial') {
                    await db.query(
                        'INSERT INTO license_history (user_id, license_key, plan, expiry_date, status) VALUES (?, ?, ?, ?, ?)',
                        [id, newKey, 'Trial', currentValidUntil, 'Active']
                    );
                }
            }
            await syncToPortal(email);
        }

        res.json({ 
            message: 'User updated successfully', 
            new_key: newKey,
            email_sent: emailSent
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getUserHistory = async (req, res) => {
    const { id } = req.params;
    try {
        const [rows] = await db.query('SELECT * FROM license_history WHERE user_id = ? ORDER BY created_at DESC', [id]);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getCompanyTeam = async (req, res) => {
    const { id } = req.params;
    console.log(`Fetching team for company user ID: ${id}`);
    try {
        const [rows] = await db.query('SELECT * FROM company_team WHERE company_user_id = ?', [id]);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deactivateUser = async (req, res) => {
    const { id } = req.params;
    try {
        const [currentUser] = await db.query('SELECT email, category, company_name FROM users WHERE id = ?', [id]);
        const user = currentUser[0];

        if (user && user.category === 'company') {
            const domainId = getCompanyIdentifier(user.email || ''); // Need to ensure email is selected below
            // Deactivate ALL company members
            await db.query(
                `UPDATE users SET status = ? 
                 WHERE (company_name = ? OR email LIKE ?) AND category = "company"`, 
                ['inactive', user.company_name, `%@${domainId}%`]
            );
            
            // Sync all members
            const [members] = await db.query(
                `SELECT email FROM users 
                 WHERE (company_name = ? OR email LIKE ?) AND category = "company"`, 
                [user.company_name, `%@${domainId}%`]
            );
            for (const member of members) {
                await syncToPortal(member.email);
            }
        } else {
            // Individual deactivation
            const [rows] = await db.query('SELECT email FROM users WHERE id = ?', [id]);
            await db.query('UPDATE users SET status = ? WHERE id = ?', ['inactive', id]);
            if (rows.length > 0) {
                await syncToPortal(rows[0].email);
            }
        }
        
        res.json({ message: 'User (and company if applicable) deactivated successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteUser = async (req, res) => {
    const { id } = req.params;
    try {
        const [user] = await db.query('SELECT email FROM users WHERE id = ?', [id]);
        await db.query('DELETE FROM users WHERE id = ?', [id]);
        
        if (user.length > 0) {
            await syncToPortal(user[0].email);
        }
        
        res.json({ message: 'User deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
exports.checkUser = async (req, res) => {
    const { email } = req.params;
    try {
        const [rows] = await db.query(
            'SELECT id, firstname, lastname, email, plan, valid_until, status, category, subscription_key, company_name FROM users WHERE email = ?',
            [email]
        );
        if (rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json(rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
