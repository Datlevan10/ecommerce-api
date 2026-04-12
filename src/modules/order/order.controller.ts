import type { Request, Response } from 'express';
import orderService from './order.service.js';
import { PaymentMethod } from '@prisma/client';

interface AuthenticatedRequest extends Request {
  customer?: {
    customerId: string;
    email: string;
  };
}

class OrderController {
  async createOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.customer) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized'
        });
        return;
      }

      const { paymentMethod, shippingAddress, note } = req.body;

      if (!paymentMethod || !Object.values(PaymentMethod).includes(paymentMethod)) {
        res.status(400).json({
          success: false,
          error: 'Invalid payment method'
        });
        return;
      }

      if (!shippingAddress || !shippingAddress.fullName || !shippingAddress.phone || 
          !shippingAddress.address || !shippingAddress.city || !shippingAddress.country) {
        res.status(400).json({
          success: false,
          error: 'Missing required shipping address fields'
        });
        return;
      }

      const order = await orderService.createOrder(req.customer.customerId, {
        paymentMethod,
        shippingAddress,
        note
      });

      res.status(201).json({
        success: true,
        data: order,
        message: 'Order created successfully'
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create order'
      });
    }
  }

  async getOrders(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.customer) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized'
        });
        return;
      }

      const orders = await orderService.getOrders(req.customer.customerId);

      res.status(200).json({
        success: true,
        data: orders,
        count: orders.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch orders'
      });
    }
  }

  async getOrderById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.customer) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized'
        });
        return;
      }

      const { id } = req.params;

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Order ID is required'
        });
        return;
      }

      const order = await orderService.getOrderById(req.customer.customerId, id);

      res.status(200).json({
        success: true,
        data: order
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'Order not found') {
        res.status(404).json({
          success: false,
          error: 'Order not found'
        });
      } else {
        res.status(500).json({
          success: false,
          error: error instanceof Error ? error.message : 'Failed to fetch order'
        });
      }
    }
  }

  async getOrderByCode(req: Request, res: Response): Promise<void> {
    try {
      const { code } = req.params;

      if (!code) {
        res.status(400).json({
          success: false,
          error: 'Order code is required'
        });
        return;
      }

      const order = await orderService.getOrderByCode(code);

      res.status(200).json({
        success: true,
        data: order
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'Order not found') {
        res.status(404).json({
          success: false,
          error: 'Order not found'
        });
      } else {
        res.status(500).json({
          success: false,
          error: error instanceof Error ? error.message : 'Failed to fetch order'
        });
      }
    }
  }

  async cancelOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.customer) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized'
        });
        return;
      }

      const { id } = req.params;

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Order ID is required'
        });
        return;
      }

      const order = await orderService.cancelOrder(req.customer.customerId, id);

      res.status(200).json({
        success: true,
        data: order,
        message: 'Order cancelled successfully'
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'Order not found') {
        res.status(404).json({
          success: false,
          error: 'Order not found'
        });
      } else if (error instanceof Error && error.message === 'Order cannot be cancelled') {
        res.status(400).json({
          success: false,
          error: 'Order cannot be cancelled'
        });
      } else {
        res.status(500).json({
          success: false,
          error: error instanceof Error ? error.message : 'Failed to cancel order'
        });
      }
    }
  }

  async getAllOrders(req: Request, res: Response): Promise<void> {
    try {
      const { status, paymentStatus, startDate, endDate } = req.query;

      const filters: any = {};
      if (status) filters.status = status as string;
      if (paymentStatus) filters.paymentStatus = paymentStatus as string;
      if (startDate) filters.startDate = new Date(startDate as string);
      if (endDate) filters.endDate = new Date(endDate as string);

      const orders = await orderService.getAllOrders(filters);

      res.status(200).json({
        success: true,
        data: orders,
        count: orders.length
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch orders'
      });
    }
  }

  async updateOrderStatus(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Order ID is required'
        });
        return;
      }

      if (!status) {
        res.status(400).json({
          success: false,
          error: 'Status is required'
        });
        return;
      }

      const validStatuses = ['pending', 'processing', 'shipped', 'completed', 'cancelled'];
      if (!validStatuses.includes(status)) {
        res.status(400).json({
          success: false,
          error: 'Invalid order status'
        });
        return;
      }

      const order = await orderService.updateOrderStatus(id, status);

      res.status(200).json({
        success: true,
        data: order,
        message: 'Order status updated successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update order status'
      });
    }
  }

  async updatePaymentStatus(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Order ID is required'
        });
        return;
      }

      if (!status) {
        res.status(400).json({
          success: false,
          error: 'Payment status is required'
        });
        return;
      }

      const validStatuses = ['pending', 'paid', 'failed', 'refunded'];
      if (!validStatuses.includes(status)) {
        res.status(400).json({
          success: false,
          error: 'Invalid payment status'
        });
        return;
      }

      const order = await orderService.updatePaymentStatus(id, status);

      res.status(200).json({
        success: true,
        data: order,
        message: 'Payment status updated successfully'
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update payment status'
      });
    }
  }
}

export default new OrderController();