import {
  ArrowRight,
  ClipboardList,
  Bell,
  HeartPulse,
  NotebookPen,
  BadgeCheck,
} from "lucide-react";
import { Joti } from "@/bloom/Joti";
import { portrait } from "@/bloom/Studio";
import "./setup-welcome.css";

function Meadow() {
  return (
    <div className="setup-meadow">
      <svg aria-hidden viewBox="0 0 340 252">
        <defs>
          <linearGradient id="morning" x2="0" y2="1">
            <stop stopColor="#c2e9eb" />
            <stop offset=".66" stopColor="#fff3c9" />
          </linearGradient>
          <clipPath id="hills">
            <rect x="37" y="10" width="266" height="232" rx="116" />
          </clipPath>
          <g id="daisy">
            <path
              d="M0 0q3 12 1 22M1 16q-3-8-9-7 2 6 9 7M1 20q5-10 10-9-1 7-10 9"
              fill="#47866c"
              stroke="#47866c"
              strokeWidth="1.3"
            />
            {[0, 60, 120, 180, 240, 300].map((angle) => (
              <ellipse
                key={angle}
                cy="-5"
                rx="3.3"
                ry="5"
                fill="currentColor"
                transform={`rotate(${angle})`}
              />
            ))}
            <circle r="3.8" fill="#efaa49" />
          </g>
          <path id="glimmer" d="M0-12Q1 0 10 0Q1 0 0 12Q-1 0-10 0Q-1 0 0-12" />
        </defs>
        <g clipPath="url(#hills)">
          <path fill="url(#morning)" d="M0 0h340v252H0z" />
          <circle
            cx="245"
            cy="69"
            r="34"
            fill="#fff8d1"
            stroke="#fff8d160"
            strokeWidth="15"
          />
          <path
            fill="#fffdf2"
            d="M27 86q3-14 19-11c1-21 29-22 33-6 11-7 26 4 27 17zm201 25q1-10 16-10c6-19 30-19 35-1q16-4 20 11z"
          />
          <path fill="#a8d5a8" d="M15 196Q104 87 263 192v72H15z" />
          <path fill="#80b894" d="M58 225Q227 116 340 151v120H58z" />
          <path fill="#c3dfa3" d="M0 165Q128 158 340 249v20H0z" />
          <ellipse cx="172" cy="222" rx="65" ry="8" fill="#386a4830" />
          <g color="#fffaf3">
            <use href="#daisy" transform="translate(79 177) rotate(-14)" />
            <use href="#daisy" transform="translate(262 185) scale(.85)" />
          </g>
          <g color="#ffd3ba">
            <use href="#daisy" transform="translate(100 199) scale(.8)" />
            <use href="#daisy" transform="translate(245 201) rotate(12)" />
          </g>
        </g>
        <g fill="#e6ac52">
          <use href="#glimmer" x="37" y="53" />
          <use href="#glimmer" x="305" y="135" />
          <use href="#glimmer" transform="translate(285 29) scale(.7)" />
        </g>
      </svg>
      <Joti shirt={0} pose="hello" greeting="first" />
    </div>
  );
}

export function SetupWelcome({ start }: { start: () => void }) {
  return (
    <>
      <div className="setup-name">
        <svg width="32" height="28" viewBox="0 0 32 28" aria-hidden>
          <path fill="#739d86" d="M15 25Q1 24 1 7q14 3 14 18" />
          <path fill="#457864" d="M17 25Q14 7 31 1q1 18-14 24" />
        </svg>
        Jotrea
      </div>
      <Meadow />
      <div>
        <h1>Hi, I’m Joti!</h1>
        <p className="setup-tagline">Your GLP-1 journey, beautifully organized.</p>
      </div>
      <ul>
        <li>
          <span>
            <NotebookPen />
          </span>
          Log your prescribed doses
        </li>
        <li>
          <span>
            <Bell />
          </span>
          Set reminders for your routine
        </li>
        <li>
          <span>
            <HeartPulse />
          </span>
          Track weight and symptoms
        </li>
      </ul>
      <div className="setup-action">
        <button onClick={start}>
          Start Your Journey <ArrowRight size={20} aria-hidden />
        </button>
        <p>
          <BadgeCheck size={17} aria-hidden />
          Pharmacist-Founded
        </p>
      </div>
    </>
  );
}

const stages = ["About you", "Your goals", "Your medication", "Finishing up"];
export function SetupProgress({ step }: { step: number }) {
  const current = step <= 4 ? 0 : step <= 8 ? 1 : step <= 11 ? 2 : 3;
  return (
    <header className="setup-progress">
      <div aria-live="polite" aria-atomic="true">
        {step !== 13 && <SetupFriend key={step} step={step} />}
        <strong>{stages[current]}</strong>
        <span>Part {current + 1} of 4</span>
      </div>
      <div aria-hidden>
        {stages.map((stage, i) => (
          <i key={stage} data-done={i <= current} />
        ))}
      </div>
    </header>
  );
}

function SetupFriend({ step }: { step: number }) {
  const notebook = step === 3 || step === 4;
  const clipboard = step === 10 || step === 11;
  const garden = step === 5 || step === 6;
  const pose =
    notebook || clipboard
      ? "pillbox"
      : garden
        ? "garden"
        : step === 7
          ? "celebration"
          : "hello";
  return (
    <div
      aria-hidden
      className="setup-friend"
      data-gesture={garden ? "plant" : step === 7 ? "bounce" : "nod"}
    >
      <img alt="" width="64" height="64" src={portrait(0, pose)} />
      {notebook && <NotebookPen className="setup-book" />}
      {clipboard && <ClipboardList className="setup-book board" />}
      {garden && <i className="setup-seed" />}
    </div>
  );
}

export function SetupSuccess() {
  return (
    <div className="setup-success">
      <Joti shirt={0} pose="hello" greeting="hello" />
      <i aria-hidden />
      <i aria-hidden />
      <i aria-hidden />
    </div>
  );
}
