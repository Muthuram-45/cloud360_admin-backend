CREATE DATABASE IF NOT EXISTS cloud_licensing;
USE cloud_licensing;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_type VARCHAR(50) DEFAULT 'client',
    role VARCHAR(50) DEFAULT 'employee',
    category ENUM('individual', 'company') DEFAULT 'individual',
    firstname VARCHAR(100),
    lastname VARCHAR(100),
    company_name VARCHAR(255) NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    contact VARCHAR(255),
    password VARCHAR(255),
    subscription_key VARCHAR(100) UNIQUE,
    plan VARCHAR(50),
    valid_until DATE,
    status ENUM('active', 'inactive', 'expired') DEFAULT 'active',
    pending_key VARCHAR(100) NULL,
    pending_plan VARCHAR(50) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    client_id INT,
    subject VARCHAR(255),
    issue TEXT,
    category VARCHAR(100) DEFAULT 'General Inquiry',
    priority VARCHAR(50) DEFAULT 'Medium',
    status ENUM('open', 'inprogress', 'review', 'complete') DEFAULT 'open',
    admin_response TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    closed_at TIMESTAMP NULL,
    FOREIGN KEY (client_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS license_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    license_key VARCHAR(100),
    plan VARCHAR(50),
    expiry_date DATE,
    status VARCHAR(20) DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS company_team (
    id INT AUTO_INCREMENT PRIMARY KEY,
    company_user_id INT,
    firstname VARCHAR(100),
    lastname VARCHAR(100),
    email VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'member',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (company_user_id) REFERENCES users(id) ON DELETE CASCADE
);
