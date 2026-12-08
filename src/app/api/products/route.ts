export const dynamic = 'force-dynamic';

import { NextResponse, NextRequest } from 'next/server';
import dbConnect from '@/lib/db';
import Product from '@/lib/models/product';
import { requireAuth } from '@/lib/auth/utils';
import { escapeRegex } from '@/lib/api';
import { z } from 'zod';
import { validationError } from '@/lib/api';

const productSchema = z.object({
  originalId: z.string().trim().min(1),
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  price: z.number().finite().nonnegative(),
  oldPrice: z.number().finite().nonnegative().optional(),
  amount: z.number().finite().nonnegative(),
  shop_category: z.string().trim().min(1),
  categories: z.array(z.string()).optional(),
  image: z.array(z.string()).optional(),
}).passthrough();

export async function GET(request: NextRequest) {
  try {
    await dbConnect();
    
    const { searchParams } = new URL(request.url);
    const query: Record<string, unknown> = {};
    
    // Search by title or description
    if (searchParams.has('search')) {
      const search = searchParams.get('search')?.trim();
      if (!search) {
        return NextResponse.json({ error: 'Search term cannot be empty' }, { status: 400 });
      }
      // Treat search punctuation literally instead of as regular-expression syntax.
      const searchRegex = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { title: searchRegex },
        { description: searchRegex }
      ];
    }
    
    // Filter by shop category
    if (searchParams.has('shop_category')) {
      query.shop_category = searchParams.get('shop_category');
    }
    
    // Filter by categories
    if (searchParams.has('categories')) {
      const categories = searchParams.get('categories')?.split(',') || [];
      query.categories = { $in: categories };
    }

    // Filter by color
    const color = searchParams.get('color')?.trim();
    if (color) {
      query.colors = new RegExp(`^${escapeRegex(color)}$`, 'i');
    }

    // Filter by price range
    if (searchParams.has('minPrice') || searchParams.has('maxPrice')) {
      const priceFilter: Record<string, number> = {};
      if (searchParams.has('minPrice')) {
        const minPrice = Number(searchParams.get('minPrice'));
        if (!Number.isFinite(minPrice) || minPrice < 0) {
          return NextResponse.json({ error: 'Invalid minimum price' }, { status: 400 });
        }
        priceFilter.$gte = minPrice;
      }
      if (searchParams.has('maxPrice')) {
        const maxPrice = Number(searchParams.get('maxPrice'));
        if (!Number.isFinite(maxPrice) || maxPrice < 0) {
          return NextResponse.json({ error: 'Invalid maximum price' }, { status: 400 });
        }
        priceFilter.$lte = maxPrice;
      }
      query.price = priceFilter;
    }

    // Pagination
    const page = Number.parseInt(searchParams.get('page') || '1', 10);
    const limit = Number.parseInt(searchParams.get('limit') || '10', 10);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return NextResponse.json({ error: 'Invalid pagination parameters' }, { status: 400 });
    }
    const skip = (page - 1) * limit;

    // Sorting
    let sort: Record<string, 1 | -1> = { createdAt: -1 };
    if (searchParams.has('sort')) {
      const [field, order] = (searchParams.get('sort') as string).split(':');
      // Limit client-selected sorting to fields supported by this endpoint.
      const allowedFields = new Set(['createdAt', 'price', 'title', 'rating']);
      if (!allowedFields.has(field)) {
        return NextResponse.json({ error: 'Invalid sort field' }, { status: 400 });
      }
      sort = { [field]: order === 'desc' ? -1 : 1 };
    }

    const products = await Product.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit);

    const total = await Product.countDocuments(query);

    return NextResponse.json({
      products,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    return NextResponse.json(
      { error: 'Failed to fetch products' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (auth.role !== 'admin') {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      );
    }

    await dbConnect();

    const body = productSchema.parse(await request.json());
    const product = await Product.create(body);

    return NextResponse.json(product, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return validationError(error);
    }
    console.error('Error creating product:', error);
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json(
      { error: message },
      { status: message === 'Authentication required' ? 401 : 500 }
    );
  }
}
