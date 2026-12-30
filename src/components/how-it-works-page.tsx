"use client";

import { ArrowLeft, ArrowRight, LockKeyhole, LockKeyholeOpen, Pause, Play, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DeployScene } from "@/components/deploy-scene";
import { CHAPTERS, STEPS } from "@/lib/deploy-walkthrough";
import { STAGE_DEFS } from "@/lib/types";

const STEP_MS = 9000;
const LAST = STEPS.length - 1;

export function HowItWorksPage() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const step = STEPS[index];
  const atEnd = index === LAST;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      setIndex(Math.min(index + 1, LAST));
      if (index + 1 >= LAST) setPlaying(false);
    }, STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, index]);

  function go(next: number) {
    setPlaying(false);
    setIndex(next);
  }

  function togglePlay() {
    if (atEnd) setIndex(0);
    setPlaying(!playing);
  }

  const planNames = STAGE_DEFS.filter((stage) => step.stages?.includes(stage.id)).map((stage) => stage.label);

  return (
    <div className="space-y-6">
      <section>
        <Link href="/launch" className="text-link">
          <ArrowLeft size={16} />
          Back to Deploy
        </Link>
        <h1 className="mt-3 font-display text-3xl md:text-4xl">How a deploy works</h1>
        <p className="mt-2 max-w-2xl text-mute">
          Follow a deploy from your browser to the live site. This is only a demonstration: nothing here connects to
          the server or changes your app.
        </p>
      </section>

      <section className="panel overflow-hidden">
        <div className="grid xl:grid-cols-[1.5fr_1fr]">
          <div className="flex flex-col justify-center p-4 sm:p-6">
            <DeployScene step={step} index={index} />
            <div className="mt-3 flex min-h-6 flex-wrap items-center gap-x-5 gap-y-1 text-sm text-mute">
              {step.packet ? (
                <span className="flex items-center gap-2">
                  <span className="size-3 rounded-full bg-brand" />
                  Moving now: <strong className="font-semibold text-text">{step.packet}</strong>
                </span>
              ) : (
                <span>All the work in this step happens on the server.</span>
              )}
              {step.secure || step.link !== "ssh" ? (
                <span className="flex items-center gap-1.5 text-live">
                  <LockKeyhole size={15} />
                  {step.secure ? "SSH connection encrypted" : "Protected by HTTPS"}
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <LockKeyholeOpen size={15} />
                  Not encrypted yet
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col border-t border-line p-5 sm:p-6 xl:border-t-0 xl:border-l">
            <div aria-live={playing ? "off" : "polite"} className="xl:min-h-[23rem]">
              <p className="text-sm text-mute">
                Step {index + 1} of {STEPS.length}
              </p>
              <h2 className="mt-1 font-display">{step.title}</h2>
              <p className="mt-2">{step.body}</p>
              <p className="mt-4 text-sm font-medium">{step.commandLabel}</p>
              <pre className="log-view mt-1.5 overflow-x-auto rounded-lg bg-[var(--log)] p-3 font-mono text-[13px] leading-6 whitespace-pre-wrap text-[var(--log-text)]">
                {step.command}
              </pre>
              {step.problem ? (
                <p className="mt-3 text-sm text-mute">
                  <strong className="font-semibold text-text">If it goes wrong: </strong>
                  {step.problem}
                </p>
              ) : null}
              {planNames.length > 0 ? (
                <p className="mt-3 text-sm text-mute">
                  Shown in your deployment as{" "}
                  <strong className="font-semibold text-text">{planNames.join(", ")}</strong>.
                </p>
              ) : null}
            </div>
            <div className="mt-5 flex flex-wrap gap-2 xl:mt-auto xl:pt-5">
              <button type="button" className="btn btn-secondary" disabled={index === 0} onClick={() => go(index - 1)}>
                <ArrowLeft size={16} />
                Back
              </button>
              <button type="button" className="btn btn-primary" disabled={atEnd} onClick={() => go(index + 1)}>
                Next
                <ArrowRight size={16} />
              </button>
              <button type="button" className="btn btn-secondary ml-auto" onClick={togglePlay}>
                {playing ? <Pause size={16} /> : atEnd ? <RotateCcw size={16} /> : <Play size={16} />}
                {playing ? "Pause" : atEnd ? "Replay" : "Play"}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="All steps" className="grid gap-4 lg:grid-cols-3">
        {CHAPTERS.map((chapter) => {
          const offset = STEPS.indexOf(chapter.steps[0]);
          return (
            <div key={chapter.title} className="panel p-4">
              <h2 className="px-2 font-display">{chapter.title}</h2>
              <ol className="mt-2">
                {chapter.steps.map((item, position) => {
                  const number = offset + position;
                  const current = number === index;
                  return (
                    <li key={item.title}>
                      <button
                        type="button"
                        aria-current={current ? "step" : undefined}
                        onClick={() => go(number)}
                        className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-raised ${
                          current ? "bg-raised font-semibold" : ""
                        }`}
                      >
                        <span
                          className={`grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold ${
                            current ? "border-brand bg-brand text-surface" : "border-mute/60"
                          }`}
                        >
                          {number + 1}
                        </span>
                        {item.title}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </section>
    </div>
  );
}
