import { useEffect, useId, useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  CircleCheck,
  Clock,
  ExternalLink,
  GraduationCap,
  ListVideo,
  MessagesSquare,
  Play,
  Send,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { api } from "../../api/client";
import type { PlaylistResult, RunSummary, SpaceSummary } from "../../api/types";
import { Meter, Spinner } from "../../components/ui";
import { useAllProgress, useProgress } from "../../hooks/useProgress";
import { useT } from "../../i18n";
import type { Dict } from "../../i18n/dict";
import { formatDuration, formatTotalDuration } from "../../lib/format";

const PREVIEW_COUNT = 5;

const PROMPTS: (keyof Dict)[] = ["ws.prompt0", "ws.prompt1", "ws.prompt3"];

const LEVEL: Record<string, keyof Dict> = {
  mixed: "prefs.level.mixed",
  beginner: "prefs.level.beginner",
  intermediate: "prefs.level.intermediate",
  advanced: "prefs.level.advanced",
};

interface Props {
  /** `null` = henuz yukleniyor. */
  runs: RunSummary[] | null;
  runsTotal: number;
  ragOn: boolean;
  onOpenPlan: (runId: string) => void;
  onViewAllPlans: () => void;
  onAsk: (spaceId: string, question: string) => void;
  onOpenRoom: () => void;
}

/**
 * Ana sayfanin karsilama alaninin altindaki ozet: son ders plani, deftere
 * soru kisayolu ve ogrenme ilerlemesi.
 */
export function HomeDashboard({ runs, runsTotal, ragOn, onOpenPlan, onViewAllPlans, onAsk, onOpenRoom }: Props) {
  const latest = runs?.find((run) => run.is_complete) ?? null;

  return (
    <div className="home">
      <div className={ragOn ? "home__grid" : "home__grid home__grid--single"}>
        <LatestPlanCard loading={runs === null} runId={latest?.run_id ?? null} onOpen={onOpenPlan} />
        {ragOn && <AskCard onAsk={onAsk} onOpenRoom={onOpenRoom} />}
      </div>
      <JourneyStats runs={runs ?? []} runsTotal={runsTotal} onViewAll={onViewAllPlans} />
    </div>
  );
}

/* ------------------------------------------------------------ son ders planı */

function LatestPlanCard({
  loading,
  runId,
  onOpen,
}: {
  loading: boolean;
  runId: string | null;
  onOpen: (runId: string) => void;
}) {
  const t = useT();
  const [plan, setPlan] = useState<PlaylistResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPlan(null);
    setError(null);
    if (!runId) return;
    let alive = true;
    api
      .getRun(runId)
      .then((body) => alive && setPlan(body.result))
      .catch((exception: Error) => alive && setError(exception.message));
    return () => {
      alive = false;
    };
  }, [runId]);

  const recommendations = plan?.recommendations ?? [];
  const { completed, toggle, count } = useProgress(plan?.run_id ?? null, recommendations.length || undefined);

  return (
    <section className="home-card home-plan" aria-labelledby="home-plan-title">
      <header className="home-card__head">
        <span className="home-card__icon" aria-hidden>
          <Sparkles className="h-4 w-4" />
        </span>
        <h2 className="home-card__title" id="home-plan-title">
          {t("home.planTitle")}
        </h2>
        {plan && recommendations.length > 0 && (
          <span className="home-card__badge">
            <CircleCheck className="h-3.5 w-3.5" aria-hidden />
            {t("home.planWatched", { done: count, total: recommendations.length })}
          </span>
        )}
      </header>

      {(loading || (runId && !plan && !error)) && (
        <div className="home-card__empty">
          <Spinner />
        </div>
      )}

      {!loading && !runId && (
        <div className="home-card__empty">
          <ListVideo className="h-7 w-7" aria-hidden />
          <p className="home-card__empty-title">{t("home.planEmptyTitle")}</p>
          <p className="meta">{t("home.planEmptyBody")}</p>
        </div>
      )}

      {error && (
        <div className="home-card__empty">
          <p className="home-card__empty-title">{t("home.planLoadFailed")}</p>
          <p className="meta">{error}</p>
        </div>
      )}

      {plan && (
        <>
          <div className="home-plan__hero">
            {recommendations[0] && (
              <a
                className="home-plan__cover"
                href={recommendations[0].video.url}
                target="_blank"
                rel="noreferrer"
                aria-label={t("home.openVideo", { title: recommendations[0].video.title })}
              >
                <img
                  src={`https://i.ytimg.com/vi/${recommendations[0].video.video_id}/hqdefault.jpg`}
                  alt=""
                  loading="lazy"
                />
                <span className="home-plan__play" aria-hidden>
                  <Play className="h-5 w-5" />
                </span>
              </a>
            )}
            <div className="min-w-0">
              <h3 className="home-plan__topic">{plan.topic}</h3>
              <div className="home-plan__facts">
                <span className="home-fact">
                  <ListVideo className="h-4 w-4" aria-hidden />
                  {t("result.lessons", { n: recommendations.length })}
                </span>
                {formatTotalDuration(
                  recommendations.map((item) => item.video.duration_sec),
                  t,
                ) && (
                  <span className="home-fact">
                    <Clock className="h-4 w-4" aria-hidden />
                    {formatTotalDuration(
                      recommendations.map((item) => item.video.duration_sec),
                      t,
                    )}
                  </span>
                )}
                {LEVEL[plan.filters.difficulty] && (
                  <span className="home-fact">
                    <BarChart3 className="h-4 w-4" aria-hidden />
                    {t(LEVEL[plan.filters.difficulty])}
                  </span>
                )}
              </div>
            </div>
          </div>

          <ol className="home-plan__list">
            {recommendations.slice(0, PREVIEW_COUNT).map((item, index) => {
              const done = completed.includes(item.video.video_id);
              return (
                <li className="home-plan__row" key={item.video.video_id}>
                  <button
                    type="button"
                    className={done ? "home-plan__num home-plan__num--done" : "home-plan__num"}
                    aria-pressed={done}
                    aria-label={t("home.toggleWatched", { title: item.video.title })}
                    onClick={() => toggle(item.video.video_id)}
                  >
                    {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : index + 1}
                  </button>
                  <img
                    className="home-plan__thumb"
                    src={`https://i.ytimg.com/vi/${item.video.video_id}/mqdefault.jpg`}
                    alt=""
                    loading="lazy"
                  />
                  <span className="home-plan__name" title={item.video.title}>
                    {item.subtopic || item.video.title}
                  </span>
                  <span className="meta home-plan__time">
                    {formatDuration(item.video.duration_sec, t) ?? ""}
                  </span>
                  <a
                    className="home-plan__open"
                    href={item.video.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t("home.openVideo", { title: item.video.title })}
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden />
                  </a>
                </li>
              );
            })}
          </ol>

          <button type="button" className="btn home-card__more" onClick={() => onOpen(plan.run_id)}>
            {t("home.viewPlan")}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </>
      )}
    </section>
  );
}

/* --------------------------------------------------------------- deftere sor */

function AskCard({
  onAsk,
  onOpenRoom,
}: {
  onAsk: (spaceId: string, question: string) => void;
  onOpenRoom: () => void;
}) {
  const t = useT();
  const selectId = useId();
  const [spaces, setSpaces] = useState<SpaceSummary[] | null>(null);
  const [spaceId, setSpaceId] = useState("");
  const [question, setQuestion] = useState("");

  useEffect(() => {
    let alive = true;
    api
      .listSpaces(50, 0)
      .then((body) => {
        if (!alive) return;
        setSpaces(body.items);
        // Kaynagi olan en yeni defter on secili: bos deftere soru sormak
        // dogrudan "kaynak yok" yanitina gider.
        const first = body.items.find((space) => space.chunk_count > 0) ?? body.items[0];
        setSpaceId(first?.space_id ?? "");
      })
      .catch(() => alive && setSpaces([]));
    return () => {
      alive = false;
    };
  }, []);

  const send = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !spaceId) return;
    onAsk(spaceId, trimmed);
  };

  return (
    <section className="home-card home-ask" aria-labelledby="home-ask-title">
      <header className="home-card__head">
        <span className="home-card__icon" aria-hidden>
          <MessagesSquare className="h-4 w-4" />
        </span>
        <h2 className="home-card__title" id="home-ask-title">
          {t("ws.askTitle")}
        </h2>
        <span className="home-card__badge home-card__badge--ok">
          <span className="home-dot" aria-hidden />
          {t("home.askBadge")}
        </span>
      </header>

      {spaces === null && (
        <div className="home-card__empty">
          <Spinner />
        </div>
      )}

      {spaces?.length === 0 && (
        <div className="home-card__empty">
          <BookOpen className="h-7 w-7" aria-hidden />
          <p className="home-card__empty-title">{t("home.askEmptyTitle")}</p>
          <p className="meta">{t("home.askEmptyBody")}</p>
          <button type="button" className="btn btn--primary" onClick={onOpenRoom}>
            {t("home.askEmptyAction")}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}

      {spaces && spaces.length > 0 && (
        <>
          {spaces.length > 1 && (
            <div className="home-ask__pick">
              <label className="label" htmlFor={selectId}>
                {t("home.askNotebook")}
              </label>
              <select id={selectId} value={spaceId} onChange={(event) => setSpaceId(event.target.value)}>
                {spaces.map((space) => (
                  <option key={space.space_id} value={space.space_id}>
                    {space.name} · {t("home.notebookSources", { n: space.source_count })}
                  </option>
                ))}
              </select>
            </div>
          )}

          <form
            className="home-ask__box"
            onSubmit={(event) => {
              event.preventDefault();
              send(question);
            }}
          >
            <input
              type="text"
              value={question}
              placeholder={t("home.askPlaceholder")}
              aria-label={t("home.askPlaceholder")}
              onChange={(event) => setQuestion(event.target.value)}
            />
            <button
              type="submit"
              className="home-ask__send"
              disabled={!question.trim()}
              aria-label={t("home.askSubmit")}
            >
              <Send className="h-4 w-4" aria-hidden />
            </button>
          </form>

          <div className="home-ask__prompts">
            {PROMPTS.map((prompt) => (
              <button key={prompt} type="button" className="chip" onClick={() => send(t(prompt))}>
                {t(prompt)}
              </button>
            ))}
          </div>

          <div className="home-card__empty home-ask__hint">
            <span className="home-ask__art" aria-hidden>
              <MessagesSquare className="h-7 w-7" />
            </span>
            <p className="meta">{t("home.askHint")}</p>
          </div>
        </>
      )}
    </section>
  );
}

/* ----------------------------------------------------------- öğrenme yolculuğu */

function JourneyStats({
  runs,
  runsTotal,
  onViewAll,
}: {
  runs: RunSummary[];
  runsTotal: number;
  onViewAll: () => void;
}) {
  const t = useT();
  const progress = useAllProgress();

  const stats = useMemo(() => {
    let watched = 0;
    let finished = 0;
    let doneKnown = 0;
    let totalKnown = 0;
    for (const run of runs) {
      const done = progress.done[run.run_id]?.length ?? 0;
      const total = progress.totals[run.run_id];
      watched += done;
      if (total) {
        totalKnown += total;
        doneKnown += Math.min(done, total);
        if (done >= total) finished += 1;
      }
    }
    const percent = totalKnown ? Math.round((doneKnown / totalKnown) * 100) : null;
    return { watched, finished, percent };
  }, [runs, progress]);

  return (
    <section className="home-journey" aria-labelledby="home-journey-title">
      <div className="home-journey__head">
        <h2 className="home-card__title" id="home-journey-title">
          <TrendingUp className="h-5 w-5" aria-hidden />
          {t("home.journeyTitle")}
        </h2>
        <button type="button" className="home-link" onClick={onViewAll}>
          {t("home.viewAll")}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="home-stats">
        <Stat icon={Play} tone="violet" value={String(stats.watched)} label={t("home.statWatched")} />
        <Stat icon={CircleCheck} tone="green" value={String(stats.finished)} label={t("home.statFinished")} />
        <Stat icon={GraduationCap} tone="blue" value={String(runsTotal)} label={t("home.statPlans")} />
        <Stat
          icon={TrendingUp}
          tone="amber"
          value={stats.percent === null ? "—" : `%${stats.percent}`}
          label={t("home.statProgress")}
        >
          {stats.percent !== null && (
            <Meter value={stats.percent} label={t("home.statProgress")} />
          )}
        </Stat>
      </div>
      <p className="hint">{t("home.statNote")}</p>
    </section>
  );
}

// Tam sinif adlari: Tailwind birlestirilmis adlari goremez ve atar.
const TONE = {
  violet: "home-stat__icon--violet",
  green: "home-stat__icon--green",
  blue: "home-stat__icon--blue",
  amber: "home-stat__icon--amber",
} as const;

function Stat({
  icon: Icon,
  tone,
  value,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  tone: "violet" | "green" | "blue" | "amber";
  value: string;
  label: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="home-stat">
      <span className={`home-stat__icon ${TONE[tone]}`} aria-hidden>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 home-stat__body">
        <p className="home-stat__value" data-numeric>
          {value}
        </p>
        <p className="home-stat__label">{label}</p>
        {children}
      </div>
    </div>
  );
}
