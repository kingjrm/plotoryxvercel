import { NextResponse } from "next/server";
import { ACTIVE_SERVERS } from "@/config/servers";

export async function GET() {
  const results = {};

  const checkServer = async (id, url) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000); // 4 second timeout

    try {
      const response = await fetch(url, {
        method: "HEAD",
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
      });

      // Treat redirects/2xx/3xx and 405 Method Not Allowed (server alive, HEAD disallowed) as online.
      const online =
        (response.status >= 200 && response.status < 400) ||
        response.status === 405;

      results[id] = {
        online,
        status: response.status,
        error: null,
      };
    } catch (err) {
      const isTimeout = err.name === "AbortError";
      results[id] = {
        online: false,
        status: 0,
        error: isTimeout ? "Timeout" : err.message || "Network Error",
      };
    } finally {
      clearTimeout(timeoutId);
    }
  };

  await Promise.all(
    ACTIVE_SERVERS.map((server) => checkServer(server.id, server.baseUrl))
  );

  return NextResponse.json(results);
}
