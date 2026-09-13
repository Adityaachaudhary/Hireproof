import type { Kit } from "@/types/kit";
import { Panel, IdTag, PriorityTag, CategoryTag } from "@/components/ui/Panel";

export function ScheduleView({ kit }: { kit: Kit }) {
  const questionById = new Map(kit.questions.map((q) => [q.id, q]));
  return (
    <div className="space-y-3">
      {kit.schedule.days.map((day) => (
        <Panel key={day.day} className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="font-sans font-medium text-sm text-ink-950">
              Day {day.day} · <span className="text-ink-600">{day.focus}</span>
            </p>
            <span className="font-mono text-xs text-ink-500">{day.minutes} min</span>
          </div>
          {day.question_ids.length === 0 ? (
            <p className="text-sm text-ink-500 font-serif italic">Light day — revisit flashcards.</p>
          ) : (
            <ul className="space-y-1">
              {day.question_ids.map((qid) => {
                const q = questionById.get(qid);
                if (!q) return null;
                return (
                  <li key={qid} className="text-sm font-serif text-ink-800 flex items-center gap-2">
                    <IdTag id={qid} />
                    <CategoryTag category={q.category} />
                    <span className="truncate">{q.prompt}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      ))}
    </div>
  );
}

export function RoleRequirementsView({ kit }: { kit: Kit }) {
  const uncovered = new Set(kit.coverage.uncovered_requirement_ids);
  return (
    <div>
      <Panel className="p-4 mb-4">
        <p className="font-sans font-medium text-ink-950">{kit.role.title}</p>
        <p className="text-sm text-ink-600 font-serif">
          {kit.role.seniority} · {kit.source.location}
        </p>
        {kit.role.responsibilities.length > 0 && (
          <ul className="mt-3 list-disc list-inside text-sm font-serif text-ink-700 space-y-0.5">
            {kit.role.responsibilities.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        )}
      </Panel>

      {uncovered.size > 0 && (
        <Panel className="p-3 mb-4 border-dashed">
          <p className="text-sm font-sans text-ink-950">
            {uncovered.size} requirement{uncovered.size === 1 ? "" : "s"} still without a question — regenerate the
            relevant question category to close the gap.
          </p>
        </Panel>
      )}

      <div className="space-y-2">
        {kit.role.requirements.map((r) => (
          <div
            key={r.id}
            className={`flex items-center gap-3 p-3 border rounded ${
              uncovered.has(r.id) ? "border-ink-950 border-dashed" : "border-ink-200"
            }`}
          >
            <IdTag id={r.id} />
            <PriorityTag priority={r.priority} />
            <CategoryTag category={r.kind} />
            <p className="text-sm font-serif text-ink-800 flex-1">{r.text}</p>
            {uncovered.has(r.id) && <span className="text-xs font-mono text-ink-950">no question yet</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
