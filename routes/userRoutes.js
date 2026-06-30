const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');

router.get('/', userController.getAllUsers);
router.post('/', userController.createUser);
router.put('/:id', userController.updateUser);
router.delete('/:id', userController.deleteUser);
router.get('/:id/history', userController.getUserHistory);
router.get('/:id/team', userController.getCompanyTeam);
router.patch('/:id/deactivate', userController.deactivateUser);
router.get('/check/:email', userController.checkUser);

module.exports = router;
