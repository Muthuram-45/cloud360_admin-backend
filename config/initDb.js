const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const initDatabase = async () => {
    try {
        // First connection without database to create it
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD
        });

        console.log('Connecting to MySQL...');

        await connection.query(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME}`);
        console.log(`Database ${process.env.DB_NAME} ensured.`);

        await connection.query(`USE ${process.env.DB_NAME}`);

        // Define expected columns for users table to ensure schema is up to date
        const tables = {
            users: [
                { name: 'firstname', type: 'VARCHAR(100)' },
                { name: 'lastname', type: 'VARCHAR(100)' },
                { name: 'password', type: 'VARCHAR(255)' },
                { name: 'category', type: "ENUM('individual', 'company') DEFAULT 'individual'" },
                { name: 'email', type: 'VARCHAR(255) NOT NULL UNIQUE' }
            ],
            tickets: [
                { name: 'subject', type: 'VARCHAR(255)' },
                { name: 'category', type: 'VARCHAR(100) DEFAULT "General Inquiry"' },
                { name: 'priority', type: 'VARCHAR(50) DEFAULT "Medium"' },
                { name: 'status', type: "ENUM('open', 'closed', 'pending', 'in_progress', 'resolved') DEFAULT 'open'" },
                { name: 'admin_response', type: 'TEXT NULL' }
            ],
            license_history: [
                { name: 'user_id', type: 'INT' },
                { name: 'license_key', type: 'VARCHAR(100)' },
                { name: 'plan', type: 'VARCHAR(50)' },
                { name: 'expiry_date', type: 'DATE' }
            ],
            company_team: [
                { name: 'company_user_id', type: 'INT' },
                { name: 'firstname', type: 'VARCHAR(100)' },
                { name: 'lastname', type: 'VARCHAR(100)' },
                { name: 'email', type: 'VARCHAR(255) NOT NULL' }
            ],
            subscription_requests: [
                { name: 'userId', type: 'INT' },
                { name: 'firstName', type: 'VARCHAR(100)' },
                { name: 'lastName', type: 'VARCHAR(100)' },
                { name: 'email', type: 'VARCHAR(255)' },
                { name: 'plan', type: 'VARCHAR(50)' },
                { name: 'status', type: "VARCHAR(50) DEFAULT 'pending'" },
                { name: 'category', type: "VARCHAR(50)" },
                { name: 'created_at', type: 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP' }
            ]
        };

        // Read and execute initial setup.sql if tables don't exist
        const sqlPath = path.join(__dirname, '..', 'database', 'setup.sql');
        const sql = fs.readFileSync(sqlPath, 'utf8');
        const statements = sql.split(';').filter(s => s.trim());

        for (let statement of statements) {
            await connection.query(statement);
        }

        // Migration: Check and add missing columns
        for (const [tableName, columns] of Object.entries(tables)) {
            // Check if table exists
            const [tableExists] = await connection.query(`SHOW TABLES LIKE '${tableName}'`);
            
            if (tableExists.length === 0) {
                console.log(`Creating missing table ${tableName}...`);
                const columnDefs = columns.map(col => `\`${col.name}\` ${col.type}`).join(', ');
                await connection.query(`CREATE TABLE ${tableName} (id INT AUTO_INCREMENT PRIMARY KEY, ${columnDefs})`);
            } else {
                const [existingColumns] = await connection.query(`SHOW COLUMNS FROM ${tableName}`);
                const columnNames = existingColumns.map(c => c.Field);

                for (const col of columns) {
                    if (!columnNames.includes(col.name)) {
                        console.log(`Adding missing column ${col.name} to ${tableName}...`);
                        await connection.query(`ALTER TABLE ${tableName} ADD COLUMN ${col.name} ${col.type}`);
                    }
                }
            }
        }

        console.log('Database schema verified and up to date.');
        await connection.end();
    } catch (error) {
        console.error('Database initialization failed:', error);
    }
};

module.exports = initDatabase;
