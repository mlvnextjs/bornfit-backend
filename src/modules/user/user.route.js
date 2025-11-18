import express from 'express';
import { userController } from './user.controller.js';
import { authenticateJWT } from '../../../middlewares/auth.js';
import uploadPhoto from '../../../middlewares/uploadPhoto.js';

const router = express.Router();

router.get('/', authenticateJWT, userController.getAll);
router.get('/:id', authenticateJWT, userController.getById);
router.post('/', authenticateJWT, uploadPhoto.single('photo'), userController.create);
router.put('/:id', authenticateJWT, uploadPhoto.single('photo'), userController.update);
router.delete('/:id', authenticateJWT, userController.delete);
export default router;
