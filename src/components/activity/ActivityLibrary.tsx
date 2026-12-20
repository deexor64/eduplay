import { ActivityDifficulty, ActivityStatus, Subject } from "@prisma/client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Paginator from "@/components/shared/pagination/Paginator";
import Retry from "@/components/shared/loading/Retry";
import usePortalData from "@/hooks/usePortalData";
import toSentenceCase from "@/lib/utils/toSentenceCase";

type LibraryProps<Item> = {
  pupil?: boolean;
  renderItem: (item: Item, refresh: () => void) => ReactNode;
};

const fieldStyle =
  "w-full min-h-11 px-2 rounded-lg border border-purple-300 bg-white text-gray-900 focus:ring-2 focus:ring-purple-700";

function Choice({ name, label, values }: { name: string; label: string; values: string[] }) {
  return (
    <label>
      {label}
      <select name={name} className={fieldStyle}>
        <option value="">All</option>
        {values.map((value) => (
          <option key={value} value={value}>
            {toSentenceCase(value)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Share library navigation while each portal keeps its own records and actions. */
export default function ActivityLibrary<Item>({ pupil = false, renderItem }: LibraryProps<Item>) {
  const [filters, setFilters] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: 10 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function applyFilters(form: HTMLFormElement, debounce: boolean) {
    clearTimeout(timer.current);
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(form)) {
      if (typeof value === "string" && value) params.set(name, value);
    }
    function apply() {
      setFilters(params.toString());
      setPagination((current) => ({ ...current, page: 1 }));
    }
    if (debounce) timer.current = setTimeout(apply, 300);
    else apply();
  }

  const params = new URLSearchParams(filters);
  params.set("page", String(pagination.page));
  params.set("limit", String(pagination.limit));
  const { data, failed, retry } = usePortalData<{ activities: Item[]; total: number }>(
    "/api/activities?" + params,
  );

  // Publication changes may remove the last match on a staff page.
  useEffect(() => {
    if (data && !data.activities.length && pagination.page > 1) {
      setPagination((current) => ({
        ...current,
        page: Math.max(1, Math.ceil(data.total / current.limit)),
      }));
    }
  }, [data, pagination.page]);

  return (
    <>
      <form
        aria-label="Filter activities"
        className={
          "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 p-4 mb-4 rounded-xl shadow-md text-sm font-bold text-purple-900 " +
          (pupil ? "bg-purple-100" : "bg-white")
        }
        onChange={(event) =>
          applyFilters(event.currentTarget, event.target instanceof HTMLInputElement)
        }
        onSubmit={(event) => {
          event.preventDefault();
          applyFilters(event.currentTarget, false);
        }}
      >
        <label>
          Section
          <input type="search" name="section" className={fieldStyle} />
        </label>
        <label>
          Title
          <input type="search" name="title" className={fieldStyle} />
        </label>
        <Choice name="grade" label="Grade" values={["1", "2", "3", "4", "5"]} />
        <Choice name="subject" label="Subject" values={Object.values(Subject)} />
        <Choice name="difficulty" label="Difficulty" values={Object.values(ActivityDifficulty)} />
        {pupil ? (
          <Choice name="completed" label="Completed" values={["Completed", "Not Completed"]} />
        ) : (
          <Choice name="status" label="Status" values={Object.values(ActivityStatus)} />
        )}
      </form>
      <div className={pupil ? "grid grid-cols-1 xl:grid-cols-2 gap-4" : "w-full"}>
        {failed ? (
          <Retry onRetry={retry}>We couldn’t load the activities.</Retry>
        ) : !data ? (
          <p className="col-span-full p-6 bg-white rounded-xl" role="status">
            Loading activities…
          </p>
        ) : !data.activities.length ? (
          <p className="col-span-full p-6 bg-white rounded-xl" role="status">
            {filters
              ? "No activities match these filters. Try changing a filter."
              : "No activities available yet."}
          </p>
        ) : (
          data.activities.map((item) => renderItem(item, retry))
        )}
      </div>
      {data && (
        <Paginator
          totalItems={data.total}
          pagination={pagination}
          setPagination={setPagination}
          pupil={pupil}
        />
      )}
    </>
  );
}
