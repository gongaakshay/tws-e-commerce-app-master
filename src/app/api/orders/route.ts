export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Order from '@/lib/models/order';
import Cart from '@/lib/models/cart';
import Product from '@/lib/models/product';
import { requireAuth } from '@/lib/auth/utils';
import { z } from 'zod';
import { validationError } from '@/lib/api';

const addressSchema = z.object({
  title: z.string().trim().optional(),
  fullName: z.string().trim().optional(),
  streetAddress: z.string().trim().optional(),
  address: z.string().trim().optional(),
  city: z.string().trim().min(1),
  zip: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  country: z.string().trim().min(1),
});

const createOrderSchema = z.object({
  shippingAddress: addressSchema,
  billingAddress: addressSchema,
  paymentMethod: z.string().trim().min(1).max(50),
  items: z.array(z.object({
    productId: z.string().trim().min(1),
    quantity: z.number().int().positive().max(99),
  })).min(1).max(100),
});

// Get user's orders
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    await dbConnect();
    
    const { searchParams } = new URL(request.url);
    const page = Number.parseInt(searchParams.get('page') || '1', 10);
    const limit = Number.parseInt(searchParams.get('limit') || '5', 10);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return NextResponse.json({ error: 'Invalid pagination parameters' }, { status: 400 });
    }
    const skip = (page - 1) * limit;
    
    const orders = await Order.find({ user: auth.userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);
    
    // Populate product details
    const populatedOrders = await Promise.all(
      orders.map(async (order) => {
        const populatedItems = await Promise.all(
          order.items.map(async (item: any) => {
            // Order items store originalId values, not the Product document _id.
            const product = await Product.findOne({ originalId: item.product });
            const itemObj = typeof item.toObject === 'function' ? item.toObject() : item;
            return {
              ...itemObj,
              product: product ? {
                _id: product._id,
                title: product.title,
                price: product.price,
                image: product.image
              } : null
            };
          })
        );
        
        return {
          ...order.toObject(),
          items: populatedItems
        };
      })
    );
    
    return NextResponse.json({
      orders: populatedOrders,
      page,
      limit
    });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return validationError(error);
    }
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json(
      { error: message },
      { status: message === 'Authentication required' ? 401 : 500 }
    );
  }
}

// Create new order from cart
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    await dbConnect();
    
    const { shippingAddress, billingAddress, paymentMethod, items } =
      createOrderSchema.parse(await request.json());
    
    // Map shipping address to match schema
    const mappedShippingAddress = {
      fullName: shippingAddress.title || shippingAddress.fullName || '',
      address: shippingAddress.streetAddress || shippingAddress.address || '',
      city: shippingAddress.city,
      postalCode: shippingAddress.zip || shippingAddress.postalCode || '',
      country: shippingAddress.country
    };

    // Use catalog prices so the submitted items cannot set their own order price.
    const pricedItems = await Promise.all(
      items.map(async (item) => {
        const product = await Product.findOne({
          $or: [{ originalId: item.productId }, { _id: item.productId }],
        }).lean();
        if (!product) {
          throw new Error(`Product ${item.productId} was not found`);
        }
        return {
          product: product.originalId,
          quantity: item.quantity,
          price: product.price,
        };
      })
    );
    const subtotal = pricedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    const shipping = 10;
    const tax = 10;
    const total = Math.round((subtotal + shipping + tax) * 100) / 100;

    let order;
    try {
      // Create order with mapped data
      order = await Order.create({
        user: auth.userId,
        items: pricedItems,
        total,
        shippingAddress: mappedShippingAddress,
        paymentMethod,
        status: 'pending',
        paymentStatus: 'pending'
      });

      // Clear the cart
      await Cart.findOneAndDelete({ user: auth.userId });

      return NextResponse.json({
        message: 'Order created successfully',
        order: order
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to create order';
      return NextResponse.json(
        { error: message },
        { status: 500 }
      );
    }
    
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return validationError(error);
    }
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json(
      { error: message },
      { status: message === 'Authentication required' ? 401 : 500 }
    );
  }
}
