import { Router } from 'express';
import reviewController from './review.controller.js';
import { authenticateCustomer } from '../../middlewares/customer.middleware.js';
import { authenticateAdmin } from '../../middlewares/admin.middleware.js';
import { authenticateStaff } from '../../middlewares/staff.middleware.js';
import { authenticateAny } from '../../middlewares/combined.middleware.js';
import { upload } from '../../middlewares/upload.middleware.js';

const router = Router();

// Public routes
router.get('/products/:productId/reviews', reviewController.getProductReviews);
router.get('/products/:productId/stats', reviewController.getReviewStats);
router.get('/top-rated-products', reviewController.getTopRatedProducts);
router.get('/reviews/:id', reviewController.getReviewById);
router.get('/reviews', reviewController.getReviews);

// Customer routes (authentication required)
router.post('/reviews', authenticateCustomer, reviewController.createReview);
router.put('/reviews/:id', authenticateCustomer, reviewController.updateReview);
router.delete('/reviews/:id', authenticateAny, reviewController.deleteReview);
router.get('/my-reviews', authenticateCustomer, reviewController.getCustomerReviews);
router.post(
  '/reviews/upload-images',
  authenticateCustomer,
  upload.array('images', 5),
  reviewController.uploadReviewImages
);

// Admin/Staff routes
router.post('/admin/reviews/:id/approve', authenticateAny, reviewController.approveReview);
router.post('/admin/reviews/:id/reject', authenticateAny, reviewController.rejectReview);
router.get('/admin/reviews/pending', authenticateAny, reviewController.getPendingReviews);

export default router;