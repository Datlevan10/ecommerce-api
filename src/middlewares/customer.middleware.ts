import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt.js';
import { sendError } from '../utils/response.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

declare global {
  namespace Express {
    interface Request {
      customer?: {
        customerId: string;
        email: string;
        fullName: string;
      };
    }
  }
}

export const authenticateCustomer = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return sendError(res, 'No token provided', 401);
    }

    const token = authHeader.substring(7);
    const decoded = verifyAccessToken(token);
    
    if (decoded.type !== 'customer') {
      return sendError(res, 'Customer access required', 403);
    }

    const customer = await prisma.customer.findUnique({
      where: { customerId: decoded.id },
      select: {
        customerId: true,
        email: true,
        fullName: true,
        status: true
      }
    });

    if (!customer) {
      return sendError(res, 'Customer not found', 404);
    }

    if (customer.status !== 'active') {
      return sendError(res, 'Account is not active', 403);
    }

    req.customer = {
      customerId: customer.customerId,
      email: customer.email,
      fullName: customer.fullName
    };
    
    req.user = decoded;
    next();
  } catch (error) {
    if (error instanceof Error) {
      if (error.name === 'TokenExpiredError') {
        return sendError(res, 'Token expired', 401);
      }
      if (error.name === 'JsonWebTokenError') {
        return sendError(res, 'Invalid token', 401);
      }
    }
    return sendError(res, 'Authentication failed', 401);
  }
};