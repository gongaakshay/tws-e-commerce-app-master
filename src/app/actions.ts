"use server";

import { cookies } from 'next/headers';

export async function createCookies(token: string) {
  if (!token || token === 'undefined' || token === '[object Object]') {
    throw new Error('A valid authentication token is required');
  }

  (await cookies()).set({
    name: "token",
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
}

export async function removeCookies() {
  (await cookies()).delete({
    name: "token",
    path: "/",
  });
}

export async function getCookies(name: string) {
  const cookieStore = await cookies();
  const cookie = await cookieStore.get(name);
  return cookie;
}

export async function authenticated() {
  const token = await getCookies("token");
  return !!token;
}
