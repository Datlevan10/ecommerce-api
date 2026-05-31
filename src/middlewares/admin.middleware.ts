import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt.js';
import { sendError } from '../utils/response.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

declare global {
  namespace Express {
    interface Request {
      admin?: {
        adminId: string;
        email: string;
        role: string;
      };
    }
  }
}

export const authenticateAdmin = async (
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
    
    if (decoded.type !== 'admin') {
      return sendError(res, 'Admin access required', 403);
    }

    const admin = await prisma.admin.findUnique({
      where: { adminId: decoded.id },
      select: {
        adminId: true,
        email: true,
        role: true
      }
    });

    if (!admin) {
      return sendError(res, 'Admin not found', 404);
    }

    req.admin = {
      adminId: admin.adminId,
      email: admin.email,
      role: admin.role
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