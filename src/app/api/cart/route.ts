export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Cart from '@/lib/models/cart';
import Product from '@/lib/models/product';
import { requireAuth } from '@/lib/auth/utils';
import { z } from 'zod';
import { validationError } from '@/lib/api';

const cartItemSchema = z.object({
  productId: z.string().trim().min(1),
  quantity: z.number().int().positive().max(99),
});

// Get user's cart
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    await dbConnect();
    
    const cart = await Cart.findOne({ user: auth.userId });
    
    if (!cart) {
      return NextResponse.json({ items: [], total: 0 });
    }

    // Populate product details
    const populatedItems = await Promise.all(
      cart.items.map(async (item) => {
        // Cart items store originalId values, not the Product document _id.
        const product = await Product.findOne({ originalId: item.product });
        const itemObj = {
  product: item.product,
  quantity: item.quantity,
  price: item.price,
};
        return {
          ...itemObj,
          product: product ? {
            _id: product._id,
            originalId: product.originalId,
            title: product.title,
            price: product.price,
            image: product.image
          } : null
        };
      })
    );

    const populatedCart = {
      ...cart.toObject(),
      items: populatedItems
    };
    
    return NextResponse.json(populatedCart);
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

// Add/Update cart item
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    await dbConnect();
    
    const { productId, quantity } = cartItemSchema.parse(await request.json());

    // Verify product exists
    const product = await Product.findOne({ originalId: productId });
    if (!product) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    // Find or create cart
    let cart = await Cart.findOne({ user: auth.userId });
    if (!cart) {
      cart = new Cart({
        user: auth.userId,
        items: [],
        total: 0
      });
    }

    // Create cart item
    // Persist the catalog price so cart totals use server-side product data.
    const cartItem = {
      product: product.originalId,
      quantity,
      price: product.price
    };

    // Find item in cart
    const existingItemIndex = cart.items.findIndex(
      item => item.product === product.originalId
    );

    if (existingItemIndex > -1) {
      // Update existing item
      cart.items[existingItemIndex].quantity = quantity;
      cart.items[existingItemIndex].price = product.price;
    } else {
      // Add new item
      cart.items.push(cartItem);
    }

    // Update total
    cart.total = cart.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    // Save cart
    await cart.save();

    // Populate product details for response
    const populatedItems = await Promise.all(
      cart.items.map(async (item) => {
        // Cart items store originalId values, not the Product document _id.
        const product = await Product.findOne({ originalId: item.product });
        const itemObj = {
  product: item.product,
  quantity: item.quantity,
  price: item.price,
};
        return {
          ...itemObj,
          product: product ? {
            _id: product._id,
            originalId: product.originalId,
            title: product.title,
            price: product.price,
            image: product.image
          } : null
        };
      })
    );

    const populatedCart = {
      ...cart.toObject(),
      items: populatedItems
    };

    return NextResponse.json(populatedCart);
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

// Clear cart
export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    await dbConnect();
    
    await Cart.findOneAndDelete({ user: auth.userId });
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json(
      { error: message },
      { status: message === 'Authentication required' ? 401 : 500 }
    );
  }
}
