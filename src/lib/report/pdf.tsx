import "server-only";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { TextProps } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { CONFIDENCE_LABELS, FEELING_LABELS, SESSION_TYPE_META } from "@/config/schedule";
import { V3_FULL_LABEL, type V3Trend } from "@/config/v3";
import { formatDate } from "@/lib/dates";
import { formatHours } from "@/lib/schedule/time";
import type { BlockReport } from "./data";
import { DIRECTION_TEXT, targetProgress, type RatingSummary } from "./summary";

/**
 * The end-of-block report as an A4 PDF. Same three parts as the page:
 * focus areas (trends + hours), goals and progress, reflections and journal.
 */

const BLUE = "#2563eb";
const INK = "#111827";
const INK_2 = "#374151";
const INK_3 = "#6b7280";
const LINE = "#e5e7eb";
const TREND_COLOUR: Record<V3Trend, string> = { up: "#15803d", same: "#4b5563", down: "#b91c1c" };
const TREND_WORD: Record<V3Trend, string> = { up: "Up", same: "Same", down: "Down" };

const s = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 48, paddingHorizontal: 40, fontFamily: "Helvetica", fontSize: 10, color: INK, lineHeight: 1.4 },
  brand: { fontSize: 8, fontFamily: "Helvetica-Bold", color: BLUE, letterSpacing: 1 },
  title: { fontSize: 20, fontFamily: "Helvetica-Bold", marginTop: 6, lineHeight: 1.2 },
  meta: { fontSize: 9.5, color: INK_2, marginTop: 6 },
  muted: { color: INK_3 },
  part: { marginTop: 18 },
  partLabel: { fontSize: 8, fontFamily: "Helvetica-Bold", color: BLUE, letterSpacing: 1 },
  partTitle: { fontSize: 14, fontFamily: "Helvetica-Bold", marginTop: 2, marginBottom: 8 },
  h3: { fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 10, marginBottom: 4 },
  stats: { flexDirection: "row", gap: 6, marginBottom: 8 },
  stat: { flex: 1, borderWidth: 1, borderColor: LINE, borderRadius: 4, padding: 6 },
  statValue: { fontSize: 13, fontFamily: "Helvetica-Bold" },
  statLabel: { fontSize: 8, color: INK_3 },
  table: { borderWidth: 1, borderColor: LINE, borderRadius: 4 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: LINE },
  headRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: LINE, backgroundColor: "#f9fafb" },
  th: { fontSize: 7.5, color: INK_3, fontFamily: "Helvetica-Bold", padding: 4 },
  td: { fontSize: 8.5, padding: 4 },
  box: { borderWidth: 1, borderColor: LINE, borderRadius: 4, padding: 8, marginBottom: 6 },
  chip: { fontSize: 8, color: INK_2, backgroundColor: "#f3f4f6", paddingVertical: 1, paddingHorizontal: 4, borderRadius: 3, marginRight: 4 },
  check: { width: 8, height: 8, borderWidth: 1, borderRadius: 2, marginTop: 2.5, marginRight: 6 },
  bar: { height: 5, backgroundColor: "#dbeafe", borderRadius: 3, flex: 1, marginRight: 8 },
  barFill: { height: 5, backgroundColor: BLUE, borderRadius: 3 },
  coach: { marginTop: 6, padding: 6, backgroundColor: "#f5f3ff", borderRadius: 4, color: INK_2 },
  footer: { position: "absolute", bottom: 20, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: INK_3 },
});

/**
 * The built-in PDF fonts only cover Western European characters. Keep accents
 * where they exist, swap the usual smart punctuation, and drop the rest (emoji).
 */
const WIN_ANSI_EXTRA = new Set([..."€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ"]);
export function pdfText(text: string): string {
  return [...text.replace(/−/g, "-").replace(/[→]/g, "->")]
    .map((ch) => {
      const code = ch.codePointAt(0)!;
      if (ch === "\n" || (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.has(ch)) return ch;
      const stripped = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return [...stripped].every((c) => c.codePointAt(0)! < 0x100) ? stripped : "";
    })
    .join("");
}

const T = ({ children, style }: { children: ReactNode; style?: TextProps["style"] }) => (
  <Text style={style}>{typeof children === "string" ? pdfText(children) : children}</Text>
);

const date = (iso: string) => formatDate(iso, { day: "numeric", month: "short", year: "numeric" });
const hrs = (h: number) => (h > 0 ? formatHours(h) : "-");

function Part({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <View style={s.part}>
      <Text style={s.partLabel} minPresenceAhead={80}>{`PART ${n}`}</Text>
      <Text style={s.partTitle} minPresenceAhead={60}>{pdfText(title)}</Text>
      {children}
    </View>
  );
}

function rating(summary: RatingSummary, labels: readonly string[]): string {
  if (summary.average === null) return "Not rated yet";
  const word = labels[Math.min(Math.max(Math.round(summary.average), 1), 5) - 1];
  const dir = summary.direction === "up" ? ", lifting through the block" : summary.direction === "down" ? ", dipping through the block" : summary.direction === "steady" ? ", steady through the block" : "";
  return `${word} on average (${summary.average}/5 over ${summary.count} session${summary.count === 1 ? "" : "s"})${dir}`;
}

function ReportDocument({ report }: { report: BlockReport }) {
  const { block, sessions } = report;
  const first = report.athlete.name.split(" ")[0];
  const weekWidth = Math.max(6, Math.min(9, 54 / Math.max(block.totalWeeks, 1)));
  const status =
    block.phase === "past"
      ? `Block finished ${date(block.endDate)}.`
      : block.phase === "current"
        ? `In progress - week ${block.currentWeek} of ${block.totalWeeks}. This is the report so far.`
        : `Starts ${date(block.startDate)}.`;

  return (
    <Document title={pdfText(`End-of-block report - ${report.athlete.name} - ${block.name}`)} author="GOE Platform" creator={V3_FULL_LABEL}>
      <Page size="A4" style={s.page}>
        <T style={s.brand}>G.O.E NEXT LEVEL · END-OF-BLOCK REPORT</T>
        <T style={s.title}>{block.name}</T>
        <T style={s.meta}>
          {`${report.athlete.name} · ${date(block.startDate)} - ${date(block.endDate)} · ${block.totalWeeks} week${block.totalWeeks === 1 ? "" : "s"}${report.coachName ? ` · Coach: ${report.coachName}` : ""}`}
        </T>
        <T style={[s.meta, s.muted]}>{status}</T>

        <Part n={1} title="Focus areas: trends and hours">
          <View style={s.stats}>
            {[
              [hrs(sessions.totalHours), "hours logged"],
              [String(sessions.done), `sessions done (of ${sessions.planned})`],
              [String(sessions.skipped), "didn't happen"],
              [String(sessions.notLogged), "not logged"],
            ].map(([v, l]) => (
              <View key={l} style={s.stat}>
                <T style={s.statValue}>{v}</T>
                <T style={s.statLabel}>{l}</T>
              </View>
            ))}
          </View>
          {report.focusAreas.length ? (
            <View style={s.table}>
              <View style={s.headRow} fixed>
                <T style={[s.th, { width: "24%" }]}>Focus area</T>
                {Array.from({ length: block.totalWeeks }, (_, i) => (
                  <T key={i} style={[s.th, { width: `${weekWidth}%`, textAlign: "center" }]}>{`Wk ${i + 1}`}</T>
                ))}
                <T style={[s.th, { width: "10%", textAlign: "right" }]}>Hours</T>
                <T style={[s.th, { flex: 1 }]}>Overall</T>
              </View>
              {report.focusAreas.map((a, idx) => (
                <View key={a.id} style={idx === report.focusAreas.length - 1 ? [s.row, { borderBottomWidth: 0 }] : s.row} wrap={false}>
                  <T style={[s.td, { width: "24%", fontFamily: "Helvetica-Bold" }]}>{a.name}</T>
                  {a.weekly.map((w) => (
                    <View key={w.week} style={{ width: `${weekWidth}%`, padding: 4, alignItems: "center" }}>
                      <Text style={{ fontSize: 8, fontFamily: "Helvetica-Bold", color: w.trend ? TREND_COLOUR[w.trend] : INK_3 }}>{w.trend ? TREND_WORD[w.trend] : "-"}</Text>
                      <Text style={{ fontSize: 7, color: INK_3 }}>{hrs(w.hours)}</Text>
                    </View>
                  ))}
                  <View style={{ width: "10%", padding: 4, alignItems: "flex-end" }}>
                    <T style={{ fontSize: 8.5, fontFamily: "Helvetica-Bold" }}>{hrs(a.totalHours)}</T>
                    {a.targetHours ? <T style={{ fontSize: 7, color: INK_3 }}>{`of ${formatHours(a.targetHours)} · ${targetProgress(a.totalHours, a.targetHours)!.percent}%`}</T> : null}
                  </View>
                  <View style={{ flex: 1, padding: 4 }}>
                    <T style={{ fontSize: 8.5 }}>{a.trends.overall ? DIRECTION_TEXT[a.trends.overall] : "Not rated yet"}</T>
                    {a.trends.rated ? <T style={{ fontSize: 7, color: INK_3 }}>{`${a.trends.up} up · ${a.trends.same} same · ${a.trends.down} down`}</T> : null}
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <T style={s.muted}>This block has no focus areas.</T>
          )}
          <T style={{ fontSize: 7.5, color: INK_3, marginTop: 4 }}>
            Up = trending up, Same = staying the same, Down = trending down, - = no rating. Hours are from logged sessions, against the target where one was set.
          </T>
        </Part>

        <Part n={2} title="Pathways and progress">
          {report.aim ? (
            <T style={{ marginBottom: 6 }}>{`Aiming for: ${[report.aim.role, report.aim.team].filter(Boolean).join(", ")}${report.aim.year ? ` by ${report.aim.year}` : ""}`}</T>
          ) : null}
          {report.roadmap.length ? (
            <View style={{ marginBottom: 6 }} wrap={false}>
              <T style={{ fontFamily: "Helvetica-Bold", marginBottom: 2 }}>The road there</T>
              {report.roadmap.map((stage, i) => (
                <View key={i} style={{ flexDirection: "row", marginTop: 2 }}>
                  <T style={{ width: 70, color: INK_3 }}>{formatDate(stage.date, { day: "numeric", month: "short", year: "numeric" })}</T>
                  <T style={{ flex: 1, color: stage.past ? INK_3 : INK }}>
                    {`${stage.title}${stage.detail ? ` – ${stage.detail}` : ""}${stage.pressing ? "  (most pressing)" : ""}${stage.past ? "  (done)" : ""}`}
                  </T>
                </View>
              ))}
            </View>
          ) : null}
          {report.goals.length ? (
            report.goals.map((g) => (
              <View key={g.horizonName} style={s.box} wrap={false}>
                <T style={{ fontSize: 8, color: BLUE, fontFamily: "Helvetica-Bold" }}>{`${g.horizonName.toUpperCase()}${g.targetDate ? `  ·  Target: ${date(g.targetDate)}` : ""}`}</T>
                <T style={{ fontSize: 11, fontFamily: "Helvetica-Bold", marginTop: 2 }}>{g.title}</T>
                {g.detail ? <T style={{ color: INK_3, marginTop: 1 }}>{g.detail}</T> : null}
                {g.progress.total ? (
                  <>
                    <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6 }}>
                      <View style={s.bar}>
                        <View style={[s.barFill, { width: `${Math.round(g.progress.fraction * 100)}%` }]} />
                      </View>
                      <T style={{ fontSize: 9, fontFamily: "Helvetica-Bold" }}>{`${g.progress.done} of ${g.progress.total} steps done`}</T>
                    </View>
                    {g.doneInBlock ? <T style={{ fontSize: 8, color: "#15803d", marginTop: 2 }}>{`${g.doneInBlock} ticked off during this block`}</T> : null}
                    <View style={{ marginTop: 4 }}>
                      {g.steps.map((step, i) => (
                        <View key={i} style={{ flexDirection: "row", marginTop: 2 }}>
                          <View style={[s.check, { borderColor: step.done ? "#15803d" : INK_3, backgroundColor: step.done ? "#15803d" : "#ffffff" }]} />
                          <T style={{ flex: 1, color: step.done ? INK_2 : INK }}>
                            {`${step.text}${step.dueDate ? `  (${!step.done && step.dueDate < report.generatedOn ? "overdue, was due" : "due"} ${formatDate(step.dueDate)})` : ""}`}
                          </T>
                        </View>
                      ))}
                    </View>
                  </>
                ) : (
                  <T style={[s.muted, { marginTop: 4 }]}>No action steps yet.</T>
                )}
              </View>
            ))
          ) : (
            <T style={s.muted}>No goals set yet.</T>
          )}
        </Part>

        <Part n={3} title="Reflections and journal">
          <T>{`How ${first} felt after sessions: ${rating(report.feeling, FEELING_LABELS)}`}</T>
          <T>{`${first}'s confidence after sessions: ${rating(report.confidence, CONFIDENCE_LABELS)}`}</T>

          <Text style={s.h3} minPresenceAhead={60}>Weekly check-ins</Text>
          {report.checkIns.length ? (
            report.checkIns.map((ci) => (
              <View key={ci.week} style={s.box} wrap={false}>
                <T style={{ fontSize: 8, color: INK_3, fontFamily: "Helvetica-Bold" }}>{`WEEK ${ci.week} · ${date(ci.date)}`}</T>
                <T style={{ marginTop: 2, color: ci.notes ? INK : INK_3 }}>{ci.notes ?? "No journal entry."}</T>
                {ci.areaNotes.map((n) => (
                  <T key={n.area} style={{ marginTop: 2, color: INK_2 }}>{`${n.area} (${TREND_WORD[n.trend]}): ${n.note}`}</T>
                ))}
                {ci.coachFeedback ? <T style={s.coach}>{`${report.coachName ?? "Coach"}: ${ci.coachFeedback}`}</T> : null}
              </View>
            ))
          ) : (
            <T style={s.muted}>No check-ins yet.</T>
          )}

          <Text style={s.h3} minPresenceAhead={60}>Session notes</Text>
          {report.journal.length ? (
            report.journal.map((e) => (
              <View key={e.id} style={s.box} wrap={false}>
                <T style={{ fontSize: 8, color: INK_3, fontFamily: "Helvetica-Bold" }}>
                  {`${formatDate(e.date, { weekday: "short", day: "numeric", month: "short" }).toUpperCase()} · ${e.name} (${SESSION_TYPE_META[e.type].label})${e.completed ? (e.hours > 0 ? ` · ${formatHours(e.hours)}` : "") : " · DIDN'T HAPPEN"}`}
                </T>
                {e.howItWent ? <T style={{ marginTop: 2 }}>{e.howItWent}</T> : null}
                {e.notes ? <T style={{ marginTop: 2, color: INK_2 }}>{e.notes}</T> : null}
                {e.feeling || e.confidence ? (
                  <View style={{ flexDirection: "row", marginTop: 4 }}>
                    {e.feeling ? <T style={s.chip}>{`Felt: ${FEELING_LABELS[e.feeling - 1]}`}</T> : null}
                    {e.confidence ? <T style={s.chip}>{`Confidence: ${CONFIDENCE_LABELS[e.confidence - 1]}`}</T> : null}
                  </View>
                ) : null}
              </View>
            ))
          ) : (
            <T style={s.muted}>No session notes yet.</T>
          )}
        </Part>

        <View style={s.footer} fixed>
          <T>{`${V3_FULL_LABEL} · Generated ${date(report.generatedOn)}`}</T>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function renderReportPdf(report: BlockReport): Promise<Buffer> {
  return renderToBuffer(<ReportDocument report={report} />);
}
