import { useState } from "react";
import { HelpCircle, Sparkles } from "lucide-react";
import { cn } from "../../lib/cn";
import { Button } from "../ui/Button";
import { GlassCard } from "../ui/GlassCard";

/**
 * Gap questions for JD requirements not found in the resume.
 * Answering "Yes" with optional detail lets the backend propose verified "add" edits.
 */
export function GapQuestions({
  gaps = [],
  answers = [],
  onAnswer,
  onApplyAnswers,
  busy = false,
}) {
  const [draftDetails, setDraftDetails] = useState({});

  if (!gaps.length && !answers.length) return null;

  const findAnswer = (skill) =>
    answers.find((a) => a.skill.toLowerCase() === skill.toLowerCase()) || null;

  const hasYesAnswer = answers.some((a) => a.has_it);

  return (
    <GlassCard
      padded="none"
      className="overflow-hidden rounded-2xl border border-white/80 bg-white/65 shadow-[0_6px_24px_-16px_rgb(43_36_29/0.18)] backdrop-blur-md"
    >
      <div className="space-y-3 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold tracking-[-0.01em] text-espresso">
              <HelpCircle className="size-3.5 text-gold" aria-hidden />
              Missing from your resume
            </h3>
            <p className="mt-0.5 text-[11.5px] text-mocha/85">
              Answer only what&apos;s true — we&apos;ll only suggest new bullets for skills you confirm.
            </p>
          </div>
          {hasYesAnswer && (
            <Button size="sm" variant="glass" icon={Sparkles} loading={busy} onClick={onApplyAnswers}>
              Suggest additions
            </Button>
          )}
        </div>

        <ul className="space-y-2">
          {gaps.map((gap) => {
            const ans = findAnswer(gap.skill);
            const detail = draftDetails[gap.skill] ?? ans?.detail ?? "";
            return (
              <li
                key={gap.skill}
                className="rounded-xl bg-ivory/65 p-2.5 ring-1 ring-inset ring-sand/55"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[12.5px] font-semibold text-espresso">{gap.skill}</span>
                    <p className="text-[11.5px] text-mocha">{gap.question}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-pressed={ans?.has_it === true}
                      onClick={() => onAnswer(gap.skill, true, detail)}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset transition-colors",
                        ans?.has_it === true
                          ? "bg-espresso text-ivory ring-espresso"
                          : "bg-white/80 text-mocha ring-sand/70 hover:bg-white hover:text-espresso",
                      )}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      aria-pressed={ans?.has_it === false}
                      onClick={() => onAnswer(gap.skill, false, "")}
                      className={cn(
                        "rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset transition-colors",
                        ans?.has_it === false
                          ? "bg-taupe text-white ring-taupe"
                          : "bg-white/80 text-mocha ring-sand/70 hover:bg-white hover:text-espresso",
                      )}
                    >
                      No
                    </button>
                  </div>
                </div>

                {ans?.has_it === true && (
                  <div className="mt-2">
                    <input
                      aria-label={`Details for ${gap.skill}`}
                      value={detail}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftDetails((prev) => ({ ...prev, [gap.skill]: val }));
                      }}
                      onBlur={(e) => onAnswer(gap.skill, true, e.target.value)}
                      placeholder="Briefly describe how you used it (e.g. Containerized FastAPI app for capstone)"
                      className="w-full rounded-lg bg-white px-2.5 py-1.5 text-[12px] text-espresso outline-none ring-1 ring-inset ring-sand/70 placeholder:text-taupe/70 focus:ring-champagne"
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </GlassCard>
  );
}
