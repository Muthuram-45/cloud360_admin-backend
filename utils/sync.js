const axios = require('axios');

const syncToPortal = async (email) => {
    try {
        const portalUrl = process.env.PORTAL_SERVER_URL || 'http://localhost:4000';
        const bridgeKey = process.env.API_BRIDGE_KEY;
        
        console.log(`[Sync] Notifying portal for ${email}...`);
        await axios.post(`${portalUrl}/api/sync-user-from-admin`, { email }, {
            headers: { 'x-api-key': bridgeKey }
        });
        console.log(`[Sync] Portal notified successfully for ${email}`);
    } catch (error) {
        console.error(`[Sync] Failed to notify portal: ${error.message}`);
    }
};

module.exports = { syncToPortal };
