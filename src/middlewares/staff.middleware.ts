import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt.js';
import { sendError } from '../utils/response.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

declare global {
  namespace Express {
    interface Request {
      staff?: {
        staffId: string;
        email: string;
        role: string;
      };
    }
  }
}

export const authenticateStaff = async (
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
    
    if (decoded.type !== 'staff') {
      return sendError(res, 'Staff access required', 403);
    }

    const staff = await prisma.staff.findUnique({
      where: { staffId: decoded.id },
      select: {
        staffId: true,
        email: true,
        role: true,
        isActive: true
      }
    });

    if (!staff) {
      return sendError(res, 'Staff not found', 404);
    }

    if (!staff.isActive) {
      return sendError(res, 'Staff account is not active', 403);
    }

    req.staff = {
      staffId: staff.staffId,
      email: staff.email,
      role: staff.role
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