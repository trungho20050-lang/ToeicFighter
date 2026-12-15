import { dispatchApi } from "@/server/handlers";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ slug: string[] }> };

export async function GET(req: Request, ctx: Ctx) {
  return dispatchApi(req, (await ctx.params).slug);
}
export async function POST(req: Request, ctx: Ctx) {
  return dispatchApi(req, (await ctx.params).slug);
}
export async function PUT(req: Request, ctx: Ctx) {
  return dispatchApi(req, (await ctx.params).slug);
}
export async function PATCH(req: Request, ctx: Ctx) {
  return dispatchApi(req, (await ctx.params).slug);
}
export async function DELETE(req: Request, ctx: Ctx) {
  return dispatchApi(req, (await ctx.params).slug);
}
