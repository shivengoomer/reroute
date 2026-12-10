import { requireUser } from "@/lib/auth";
import { database } from "@/lib/database";
import { errorResponse } from "@/lib/http";
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const activity = user
      ? (
          await (
            await database()
          ).activity
            .find({ workspaceId: user.workspaceId })
            .sort({ createdAt: -1 })
            .limit(200)
            .toArray()
        ).map(({ _id, ...event }) => ({ id: _id, ...event }))
      : [];
    return Response.json({ activity, mode: "workspace" });
  } catch (error) {
    return errorResponse(error);
  }
}
