import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const POLL_INTERVAL_MS = 1500;
const TERMINAL = new Set(["ready", "failed"]);

/**
 * SSE endpoint — streams kit status/progress_step updates until the kit
 * reaches a terminal state (ready | failed). The client connects once and
 * receives push events instead of polling every 2.5 s.
 *
 * Event shape:  data: {"status":"generating","progress_step":"Building flashcards"}\n\n
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: object) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // client already disconnected
        }
      };

      const poll = async (): Promise<void> => {
        if (request.signal.aborted) { controller.close(); return; }

        const { data } = await supabase
          .from("kits")
          .select("status, progress_step, error_message")
          .eq("id", id)
          .maybeSingle();

        if (!data) {
          send({ error: "NOT_FOUND" });
          controller.close();
          return;
        }

        send({
          status: data.status,
          progress_step: data.progress_step,
          error_message: data.error_message,
        });

        if (TERMINAL.has(data.status as string)) {
          controller.close();
          return;
        }

        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
        return poll();
      };

      await poll();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
