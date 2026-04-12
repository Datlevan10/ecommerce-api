import { Router } from 'express';
import orderController from './order.controller.js';
import { customerAuth } from '../../middlewares/auth.middleware.js';
import { body } from 'express-validator';
import { validateRequest } from '../../middlewares/validation.middleware.js';

const router = Router();

router.get('/track/:code', orderController.getOrderByCode);

router.use(customerAuth);

router.post(
  '/',
  [
    body('paymentMethod').notEmpty().withMessage('Payment method is required'),
    body('shippingAddress.fullName').notEmpty().withMessage('Full name is required'),
    body('shippingAddress.phone').notEmpty().withMessage('Phone is required'),
    body('shippingAddress.address').notEmpty().withMessage('Address is required'),
    body('shippingAddress.city').notEmpty().withMessage('City is required'),
    body('shippingAddress.country').notEmpty().withMessage('Country is required'),
    validateRequest
  ],
  orderController.createOrder
);

router.get('/', orderController.getOrders);

router.get('/:id', orderController.getOrderById);

router.post('/:id/cancel', orderController.cancelOrder);

router.get('/admin/all', orderController.getAllOrders);
router.put('/admin/:id/status', orderController.updateOrderStatus);
router.put('/admin/:id/payment-status', orderController.updatePaymentStatus);

export default router;