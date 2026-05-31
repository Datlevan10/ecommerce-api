import type { Request, Response } from 'express';
import reviewService from './review.service.js';
import { sendSuccess, sendError } from '../../utils/response.js';
import type { CreateReviewDto, UpdateReviewDto } from './review.service.js';

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role?: string;
  };
  customer?: {
    customerId: string;
    email: string;
  };
  admin?: {
    adminId: string;
    email: string;
    role: string;
  };
  staff?: {
    staffId: string;
    email: string;
    role: string;
  };
}

class ReviewController {
  async createReview(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.customer) {
        return sendError(res, 'Not authenticated', 401);
      }

      const { productId, orderId, rating, comment, images } = req.body;

      if (!productId) {
        return sendError(res, 'Product ID is required', 400);
      }

      if (!rating || rating < 1 || rating > 5) {
        return sendError(res, 'Rating must be between 1 and 5', 400);
      }

      const reviewData: CreateReviewDto = {
        productId,
        orderId,
        rating: Number(rating),
        comment: comment?.trim(),
        images: images && Array.isArray(images) ? images : undefined
      };

      const review = await reviewService.createReview(req.customer.customerId, reviewData);
      sendSuccess(res, review, 'Review submitted successfully. It will be visible after approval', 201);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('already reviewed')) {
          sendError(res, error.message, 409);
        } else if (error.message.includes('not found')) {
          sendError(res, error.message, 404);
        } else if (error.message.includes('only review products')) {
          sendError(res, error.message, 403);
        } else {
          sendError(res, error.message, 400);
        }
      } else {
        sendError(res, 'Failed to create review', 500);
      }
    }
  }

  async updateReview(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.customer) {
        return sendError(res, 'Not authenticated', 401);
      }

      const { id } = req.params;
      const { rating, comment, images } = req.body;

      if (!id) {
        return sendError(res, 'Review ID is required', 400);
      }

      if (rating && (rating < 1 || rating > 5)) {
        return sendError(res, 'Rating must be between 1 and 5', 400);
      }

      const updateData: UpdateReviewDto = {};
      if (rating !== undefined) updateData.rating = Number(rating);
      if (comment !== undefined) updateData.comment = comment?.trim() || null;
      if (images !== undefined) updateData.images = Array.isArray(images) ? images : [];

      const review = await reviewService.updateReview(req.customer.customerId, id, updateData);
      sendSuccess(res, review, 'Review updated successfully. It will be visible after re-approval');
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'Review not found') {
          sendError(res, error.message, 404);
        } else if (error.message.includes('only edit your own')) {
          sendError(res, error.message, 403);
        } else {
          sendError(res, error.message, 400);
        }
      } else {
        sendError(res, 'Failed to update review', 500);
      }
    }
  }

  async deleteReview(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;

      if (!id) {
        return sendError(res, 'Review ID is required', 400);
      }

      let userId: string;
      let userType: 'customer' | 'admin' | 'staff';

      if (req.customer) {
        userId = req.customer.customerId;
        userType = 'customer';
      } else if (req.admin) {
        userId = req.admin.adminId;
        userType = 'admin';
      } else if (req.staff) {
        userId = req.staff.staffId;
        userType = 'staff';
      } else {
        return sendError(res, 'Not authenticated', 401);
      }

      const result = await reviewService.deleteReview(id, userId, userType);
      sendSuccess(res, result);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'Review not found') {
          sendError(res, error.message, 404);
        } else if (error.message.includes('only delete your own')) {
          sendError(res, error.message, 403);
        } else {
          sendError(res, error.message, 400);
        }
      } else {
        sendError(res, 'Failed to delete review', 500);
      }
    }
  }

  async getReviewById(req: Request, res: Response) {
    try {
      const { id } = req.params;

      if (!id) {
        return sendError(res, 'Review ID is required', 400);
      }

      const review = await reviewService.getReviewById(id);
      sendSuccess(res, review);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'Review not found') {
          sendError(res, error.message, 404);
        } else {
          sendError(res, error.message, 400);
        }
      } else {
        sendError(res, 'Failed to fetch review', 500);
      }
    }
  }

  async getProductReviews(req: Request, res: Response) {
    try {
      const { productId } = req.params;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      if (!productId) {
        return sendError(res, 'Product ID is required', 400);
      }

      const result = await reviewService.getProductReviews(productId, page, limit);
      sendSuccess(res, result);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'Product not found') {
          sendError(res, error.message, 404);
        } else {
          sendError(res, error.message, 400);
        }
      } else {
        sendError(res, 'Failed to fetch product reviews', 500);
      }
    }
  }

  async getCustomerReviews(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.customer) {
        return sendError(res, 'Not authenticated', 401);
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await reviewService.getCustomerReviews(req.customer.customerId, page, limit);
      sendSuccess(res, result);
    } catch (error) {
      sendError(res, 'Failed to fetch customer reviews', 500);
    }
  }

  async getReviews(req: Request, res: Response) {
    try {
      const { productId, customerId, rating, isApproved } = req.query;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const filters: any = {};
      if (productId) filters.productId = productId as string;
      if (customerId) filters.customerId = customerId as string;
      if (rating) filters.rating = parseInt(rating as string);
      if (isApproved !== undefined) filters.isApproved = isApproved === 'true';

      const result = await reviewService.getReviews(filters, page, limit);
      sendSuccess(res, result);
    } catch (error) {
      sendError(res, 'Failed to fetch reviews', 500);
    }
  }

  async approveReview(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.admin && !req.staff) {
        return sendError(res, 'Not authorized', 403);
      }

      const { id } = req.params;

      if (!id) {
        return sendError(res, 'Review ID is required', 400);
      }

      const approverId = req.admin?.adminId || req.staff?.staffId || '';
      const review = await reviewService.approveReview(id, approverId);
      sendSuccess(res, review, 'Review approved successfully');
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'Review not found') {
          sendError(res, error.message, 404);
        } else {
          sendError(res, error.message, 400);
        }
      } else {
        sendError(res, 'Failed to approve review', 500);
      }
    }
  }

  async rejectReview(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.admin && !req.staff) {
        return sendError(res, 'Not authorized', 403);
      }

      const { id } = req.params;

      if (!id) {
        return sendError(res, 'Review ID is required', 400);
      }

      const review = await reviewService.rejectReview(id);
      sendSuccess(res, review, 'Review rejected successfully');
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'Review not found') {
          sendError(res, error.message, 404);
        } else {
          sendError(res, error.message, 400);
        }
      } else {
        sendError(res, 'Failed to reject review', 500);
      }
    }
  }

  async getReviewStats(req: Request, res: Response) {
    try {
      const { productId } = req.params;

      if (!productId) {
        return sendError(res, 'Product ID is required', 400);
      }

      const stats = await reviewService.getReviewStats(productId);
      sendSuccess(res, stats);
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'Product not found') {
          sendError(res, error.message, 404);
        } else {
          sendError(res, error.message, 400);
        }
      } else {
        sendError(res, 'Failed to fetch review statistics', 500);
      }
    }
  }

  async getPendingReviews(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.admin && !req.staff) {
        return sendError(res, 'Not authorized', 403);
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;

      const result = await reviewService.getPendingReviews(page, limit);
      sendSuccess(res, result);
    } catch (error) {
      sendError(res, 'Failed to fetch pending reviews', 500);
    }
  }

  async getTopRatedProducts(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 10;

      const products = await reviewService.getTopRatedProducts(limit);
      sendSuccess(res, products);
    } catch (error) {
      sendError(res, 'Failed to fetch top-rated products', 500);
    }
  }

  async uploadReviewImages(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.customer) {
        return sendError(res, 'Not authenticated', 401);
      }

      if (!req.files || !Array.isArray(req.files)) {
        return sendError(res, 'No images uploaded', 400);
      }

      const imageUrls = (req.files as Express.Multer.File[]).map(
        file => `/uploads/reviews/${file.filename}`
      );

      sendSuccess(res, { images: imageUrls }, 'Images uploaded successfully');
    } catch (error) {
      sendError(res, 'Failed to upload images', 500);
    }
  }
}

export default new ReviewController();