import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { sign, type Claims } from "./security";
import type { ToolName } from "./tool-service";
export async function connectTools(
  origin: string,
  capability: Claims,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  const client = new Client({ name: "reroute-agent", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(
    new URL("/api/mcp", origin),
    {
      requestInit: { headers: { Authorization: `Bearer ${sign(capability)}` } },
      fetch: (url, init) =>
        fetch(url, {
          ...init,
          signal: AbortSignal.any([
            signal,
            ...(init?.signal ? [init.signal] : []),
          ]),
        }),
    },
  );
  try {
    await client.connect(transport);
  } catch (error) {
    await client.close();
    throw error;
  }
  return {
    async call(
      name: ToolName,
      args: Record<string, unknown> = {},
    ): Promise<unknown> {
      signal.throwIfAborted();
      const result = await client.callTool(
        { name, arguments: args },
        { signal, timeout: 15000 },
      );
      const content = result.content
        .filter((item) => item.type === "text")
        .map((item) => item.text)
        .join("\n");
      if (result.isError) throw new Error(content);
      return JSON.parse(content) as unknown;
    },
    close: () => client.close(),
  };
}
