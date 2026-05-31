import { PrismaClient } from '@prisma/client';
import type { Prisma } from '@prisma/client';

const prisma = new PrismaClient();

export interface CreateReviewDto {
  productId: string;
  orderId?: string;
  rating: number;
  comment?: string;
  images?: string[];
}

export interface UpdateReviewDto {
  rating?: number;
  comment?: string;
  images?: string[];
}

export interface ReviewFilters {
  productId?: string;
  customerId?: string;
  rating?: number;
  isApproved?: boolean;
}

class ReviewService {
  async checkCustomerPurchase(customerId: string, productId: string): Promise<boolean> {
    const order = await prisma.order.findFirst({
      where: {
        customerId,
        orderStatus: {
          in: ['completed', 'shipped']
        },
        orderDetails: {
          some: {
            productId
          }
        }
      }
    });
    
    return !!order;
  }

  async createReview(customerId: string, data: CreateReviewDto) {
    if (data.rating < 1 || data.rating > 5) {
      throw new Error('Rating must be between 1 and 5');
    }

    const hasPurchased = await this.checkCustomerPurchase(customerId, data.productId);
    if (!hasPurchased) {
      throw new Error('You can only review products you have purchased');
    }

    const existingReview = await prisma.review.findUnique({
      where: {
        productId_customerId: {
          productId: data.productId,
          customerId
        }
      }
    });

    if (existingReview) {
      throw new Error('You have already reviewed this product');
    }

    const product = await prisma.product.findUnique({
      where: { productId: data.productId }
    });

    if (!product) {
      throw new Error('Product not found');
    }

    const review = await prisma.$transaction(async (tx) => {
      const newReview = await tx.review.create({
        data: {
          productId: data.productId,
          customerId,
          orderId: data.orderId,
          rating: data.rating,
          comment: data.comment,
          images: data.images || [],
          isApproved: false
        },
        include: {
          customer: {
            select: {
              customerId: true,
              fullName: true,
              avatarUrl: true
            }
          },
          product: {
            select: {
              productId: true,
              productName: true,
              image: true
            }
          }
        }
      });

      await this.updateProductRating(tx, data.productId);

      return newReview;
    });

    return review;
  }

  async updateReview(customerId: string, reviewId: string, data: UpdateReviewDto) {
    if (data.rating && (data.rating < 1 || data.rating > 5)) {
      throw new Error('Rating must be between 1 and 5');
    }

    const review = await prisma.review.findUnique({
      where: { reviewId }
    });

    if (!review) {
      throw new Error('Review not found');
    }

    if (review.customerId !== customerId) {
      throw new Error('You can only edit your own reviews');
    }

    const updatedReview = await prisma.$transaction(async (tx) => {
      const updated = await tx.review.update({
        where: { reviewId },
        data: {
          rating: data.rating,
          comment: data.comment,
          images: data.images,
          isApproved: false,
          approvedAt: null,
          approvedBy: null
        },
        include: {
          customer: {
            select: {
              customerId: true,
              fullName: true,
              avatarUrl: true
            }
          },
          product: {
            select: {
              productId: true,
              productName: true,
              image: true
            }
          }
        }
      });

      await this.updateProductRating(tx, review.productId);

      return updated;
    });

    return updatedReview;
  }

  async deleteReview(reviewId: string, userId: string, userType: 'customer' | 'admin' | 'staff') {
    const review = await prisma.review.findUnique({
      where: { reviewId }
    });

    if (!review) {
      throw new Error('Review not found');
    }

    if (userType === 'customer' && review.customerId !== userId) {
      throw new Error('You can only delete your own reviews');
    }

    await prisma.$transaction(async (tx) => {
      await tx.review.delete({
        where: { reviewId }
      });

      await this.updateProductRating(tx, review.productId);
    });

    return { message: 'Review deleted successfully' };
  }

  async getReviewById(reviewId: string) {
    const review = await prisma.review.findUnique({
      where: { reviewId },
      include: {
        customer: {
          select: {
            customerId: true,
            fullName: true,
            avatarUrl: true
          }
        },
        product: {
          select: {
            productId: true,
            productName: true,
            image: true
          }
        }
      }
    });

    if (!review) {
      throw new Error('Review not found');
    }

    return review;
  }

  async getReviews(filters: ReviewFilters, page: number = 1, limit: number = 10) {
    const skip = (page - 1) * limit;
    
    const where: Prisma.ReviewWhereInput = {};
    
    if (filters.productId) where.productId = filters.productId;
    if (filters.customerId) where.customerId = filters.customerId;
    if (filters.rating) where.rating = filters.rating;
    if (filters.isApproved !== undefined) where.isApproved = filters.isApproved;

    const [reviews, total] = await Promise.all([
      prisma.review.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: {
            select: {
              customerId: true,
              fullName: true,
              avatarUrl: true
            }
          },
          product: {
            select: {
              productId: true,
              productName: true,
              image: true
            }
          }
        }
      }),
      prisma.review.count({ where })
    ]);

    return {
      reviews,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  async getProductReviews(productId: string, page: number = 1, limit: number = 10) {
    const product = await prisma.product.findUnique({
      where: { productId }
    });

    if (!product) {
      throw new Error('Product not found');
    }

    return this.getReviews({ productId, isApproved: true }, page, limit);
  }

  async getCustomerReviews(customerId: string, page: number = 1, limit: number = 10) {
    return this.getReviews({ customerId }, page, limit);
  }

  async approveReview(reviewId: string, approverId: string) {
    const review = await prisma.review.findUnique({
      where: { reviewId }
    });

    if (!review) {
      throw new Error('Review not found');
    }

    const approved = await prisma.review.update({
      where: { reviewId },
      data: {
        isApproved: true,
        approvedAt: new Date(),
        approvedBy: approverId
      },
      include: {
        customer: {
          select: {
            customerId: true,
            fullName: true,
            avatarUrl: true
          }
        },
        product: {
          select: {
            productId: true,
            productName: true,
            image: true
          }
        }
      }
    });

    return approved;
  }

  async rejectReview(reviewId: string) {
    const review = await prisma.review.findUnique({
      where: { reviewId }
    });

    if (!review) {
      throw new Error('Review not found');
    }

    const rejected = await prisma.review.update({
      where: { reviewId },
      data: {
        isApproved: false,
        approvedAt: null,
        approvedBy: null
      },
      include: {
        customer: {
          select: {
            customerId: true,
            fullName: true,
            avatarUrl: true
          }
        },
        product: {
          select: {
            productId: true,
            productName: true,
            image: true
          }
        }
      }
    });

    return rejected;
  }

  async getReviewStats(productId: string) {
    const product = await prisma.product.findUnique({
      where: { productId }
    });

    if (!product) {
      throw new Error('Product not found');
    }

    const stats = await prisma.review.groupBy({
      by: ['rating'],
      where: {
        productId,
        isApproved: true
      },
      _count: {
        rating: true
      }
    });

    const ratingDistribution = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0
    };

    stats.forEach(stat => {
      ratingDistribution[stat.rating as keyof typeof ratingDistribution] = stat._count.rating;
    });

    const totalReviews = await prisma.review.count({
      where: {
        productId,
        isApproved: true
      }
    });

    const averageRating = totalReviews > 0
      ? stats.reduce((sum, stat) => sum + (stat.rating * stat._count.rating), 0) / totalReviews
      : 0;

    return {
      productId,
      averageRating: Math.round(averageRating * 10) / 10,
      totalReviews,
      ratingDistribution
    };
  }

  private async updateProductRating(tx: Prisma.TransactionClient, productId: string) {
    const stats = await tx.review.aggregate({
      where: {
        productId,
        isApproved: true
      },
      _avg: {
        rating: true
      },
      _count: {
        rating: true
      }
    });

    await tx.product.update({
      where: { productId },
      data: {
        averageReview: stats._avg.rating || 0,
        totalReview: stats._count.rating || 0
      }
    });
  }

  async getPendingReviews(page: number = 1, limit: number = 10) {
    return this.getReviews({ isApproved: false }, page, limit);
  }

  async getTopRatedProducts(limit: number = 10) {
    const products = await prisma.product.findMany({
      where: {
        totalReview: {
          gt: 0
        },
        isActive: true
      },
      orderBy: [
        { averageReview: 'desc' },
        { totalReview: 'desc' }
      ],
      take: limit,
      include: {
        category: {
          select: {
            categoryId: true,
            categoryName: true,
            slug: true
          }
        }
      }
    });

    return products;
  }
}

export default new ReviewService();