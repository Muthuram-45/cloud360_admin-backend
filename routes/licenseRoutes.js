const express = require('express');
const router = express.Router();
const licenseController = require('../controllers/licenseController');

const subscriptionRequestController = require('../controllers/subscriptionRequestController');

router.post('/validate', licenseController.validateLicense);
router.post('/activate', licenseController.activateLicense);

// Subscription Requests
router.post('/subscription-request', subscriptionRequestController.createSubscriptionRequest);
router.get('/subscription-requests', subscriptionRequestController.getAllSubscriptionRequests);
router.get('/subscription-requests/count', subscriptionRequestController.getPendingCount);
router.put('/subscription-request/:id', subscriptionRequestController.updateRequestStatus);
router.delete('/subscription-request/:id', subscriptionRequestController.deleteSubscriptionRequest);

module.exports = router;
