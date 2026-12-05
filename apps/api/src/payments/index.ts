import { Elysia } from "elysia";

export const payments = new Elysia({ prefix: "/payments" }).get("/");
