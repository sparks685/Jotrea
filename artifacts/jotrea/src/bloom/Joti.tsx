import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { portrait } from "./Studio";
import { POSES } from "./Art";
import "./joti.css";

type Pose = keyof typeof POSES;
export function Joti({
  shirt,
  pose,
  greeting,
  response,
}: {
  shirt: number;
  pose: Pose;
  greeting?: "first" | "return" | "hello";
  response?: string;
}) {
  const [taps, tap] = useState(0);
  useEffect(() => {
    if (!taps) return;
    const timer = setTimeout(() => tap(0), 1300);
    return () => clearTimeout(timer);
  }, [taps]);
  const src = portrait(shirt, pose);
  return (
    <button
      type="button"
      className="joti-friend"
      aria-label="Say hello to Joti"
      onClick={() => tap((n) => n + 1)}
    >
      <span
        className="joti-body"
        data-tap={!!taps}
        data-arrival={greeting}
        data-response={response}
      >
        <img src={src} alt={POSES[pose]} width={460} height={460} />
        {pose === "hello" && (
          <img
            className="joti-paw"
            aria-hidden
            src={src}
            alt=""
            width={460}
            height={460}
          />
        )}
      </span>
      <span role="status" className="joti-reply">
        {!!taps && (
          <span key={taps}>
            <Heart size={15} fill="currentColor" aria-hidden />
            Hi, friend!
          </span>
        )}
      </span>
    </button>
  );
}
