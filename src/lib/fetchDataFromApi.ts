import axios from "axios";

const baseURL =
  typeof window !== "undefined"
    ? `${window.location.origin}/api`
    : process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api";

export const axiosInstance = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

const fetchData = {
  get: (url: string, params: Record<string, unknown> = {}) =>
    axiosInstance.get(url, { params }),
  post: (url: string, data: unknown = {}) => axiosInstance.post(url, data),
};

export default fetchData;
