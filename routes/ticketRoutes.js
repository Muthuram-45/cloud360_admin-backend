const express = require('express');
const router = express.Router();
const ticketController = require('../controllers/ticketController');

router.get('/', ticketController.getAllTickets);
router.get('/client/:client_id', ticketController.getClientTickets);
router.post('/', ticketController.createTicket);
router.put('/:id', ticketController.updateTicket);
router.patch('/:id/close', ticketController.closeTicket);

module.exports = router;
