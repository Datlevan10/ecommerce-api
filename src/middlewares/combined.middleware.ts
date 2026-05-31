import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt.js';
import { sendError } from '../utils/response.js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const authenticateAny = async (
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
    
    if (decoded.type === 'customer') {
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
    } else if (decoded.type === 'admin') {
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
    } else if (decoded.type === 'staff') {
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
    } else {
      return sendError(res, 'Invalid user type', 403);
    }
    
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