import type { ServerContext } from "@modelcontextprotocol/server";
import { createMcpHandler } from "mcp-handler";
import { verify } from "@/lib/security";
import {
  executeTool,
  toolDescriptions,
  toolInputs,
  type ToolName,
} from "@/lib/tool-service";
export const runtime = "nodejs";
export const maxDuration = 60;
async function handle(request: Request) {
  let capability;
  try {
    capability = verify(
      request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "",
      "mcp",
    );
  } catch {
    return Response.json(
      { error: "Server capability required." },
      { status: 401 },
    );
  }
  const handler = createMcpHandler(
    (server) => {
      for (const name of Object.keys(toolInputs) as ToolName[]) {
        server.registerTool(
          name,
          {
            description: toolDescriptions[name],
            inputSchema: toolInputs[name],
          },
          async (input: unknown, extra: ServerContext) => {
            try {
              const signal = AbortSignal.any([
                request.signal,
                extra.mcpReq.signal,
              ]);
              const result = await executeTool(name, input, capability, signal);
              return {
                content: [
                  { type: "text" as const, text: JSON.stringify(result) },
                ],
              };
            } catch (error) {
              return {
                isError: true,
                content: [
                  {
                    type: "text" as const,
                    text:
                      error instanceof Error ? error.message : "Tool failed.",
                  },
                ],
              };
            }
          },
        );
      }
    },
    { serverInfo: { name: "reroute-tools", version: "1.0.0" } },
  );
  return handler(request);
}
export { handle as GET, handle as POST, handle as DELETE };
